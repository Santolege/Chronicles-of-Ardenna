/**
 * Full-Screen Hand-Drawn Parchment 2D Tactical Map (Valkyria Chronicles Staff Map Style)
 *
 * Driven 100% live from `BattleState` geometry (zero duplicate map definitions):
 *  - Every building, wall, street, boulevard, alley, railway, river, bridge, ramp,
 *    plateau elevation tier, enterable interior, destroyed rubble, camp, secret,
 *    and unit updates automatically whenever `BattleState` changes.
 *  - Supports pan/zoom, floor filter (All / Ground / Upper), route & AP preview,
 *    unit selection, and instant seamless return to 3rd-person view.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Eye,
  Layers,
  Map as MapIcon,
  Minus,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import { computeTacticalPath } from '../game/collisions';
import { getBuildingDoorway } from '../game/elevation';
import type { Locale } from '../game/i18n';
import type { BattleState, BattleUnit, MapObstacle } from '../game/types';
import { useI18n } from '../i18n/I18nContext';

type FloorFilter = 'all' | 'ground' | 'upper';

interface TacticalMap2DProps {
  battle: BattleState;
  onSelectUnit: (unitId: string) => void;
  onClose: () => void;
}

const MAP_COPY: Record<
  Locale,
  {
    title: string;
    subtitle: string;
    floorAll: string;
    floorGround: string;
    floorUpper: string;
    legendTitle: string;
    legAlly: string;
    legEnemy: string;
    legTank: string;
    legCamp: string;
    legEnterable: string;
    legHighGround: string;
    legRail: string;
    legWater: string;
    legSecret: string;
    hint: string;
    return3D: string;
    resetView: string;
    routePreview: (ap: number, distM: number, ok: boolean) => string;
    scaleNote: string;
    selectedUnitLabel: (name: string, ap: number, maxAp: number) => string;
    clickToSelect: string;
  }
> = {
  ru: {
    title: 'Штабная тактическая карта',
    subtitle: 'Оперативная обстановка в реальном времени',
    floorAll: 'Все уровни',
    floorGround: 'Земля / 1-й эт.',
    floorUpper: 'Высоты / 2-й эт.',
    legendTitle: 'Условные обозначения',
    legAlly: 'Отряд Арденны',
    legEnemy: 'Войска Империи',
    legTank: 'Бронетехника',
    legCamp: 'База / КП',
    legEnterable: 'Вход в здание',
    legHighGround: 'Возвышенность / утёс',
    legRail: 'Ж/Д или трамвай',
    legWater: 'Река / пропасть',
    legSecret: 'Секрет / тайник',
    hint: 'ЛКМ по бойцу — выбор и переход в 3-е лицо · Наведение — расчёт маршрута и AP · Колесо / перетаскивание — зум и панорама',
    return3D: 'К 3D-камере [M / Esc]',
    resetView: 'Сброс',
    routePreview: (ap, distM, ok) =>
      ok ? `Маршрут: ~${distM} м · расход ${ap} AP` : `Маршрут недоступен (~${distM} м)`,
    scaleNote: '1 клетка ≈ 20 м',
    selectedUnitLabel: (name, ap, maxAp) => `Активен: ${name} (${Math.round(ap)}/${maxAp} AP)`,
    clickToSelect: 'Нажмите на синий значок отряда для активации',
  },
  en: {
    title: 'Tactical Staff Map',
    subtitle: 'Live Battlefield Situation Overlay',
    floorAll: 'All Levels',
    floorGround: 'Ground / 1F',
    floorUpper: 'Heights / 2F',
    legendTitle: 'Map Legend',
    legAlly: 'Ardenna Squad',
    legEnemy: 'Imperial Forces',
    legTank: 'Armored Vehicle',
    legCamp: 'Camp / HQ',
    legEnterable: 'Enterable Building',
    legHighGround: 'High Ground / Terrace',
    legRail: 'Railway / Tram',
    legWater: 'River / Chasm',
    legSecret: 'Secret Cache',
    hint: 'Click a friendly badge to select & enter 3rd-person · Hover terrain for route & AP preview · Wheel / drag to zoom & pan',
    return3D: 'Return to 3D [M / Esc]',
    resetView: 'Reset',
    routePreview: (ap, distM, ok) =>
      ok ? `Route: ~${distM} m · cost ${ap} AP` : `Route blocked (~${distM} m)`,
    scaleNote: '1 grid ≈ 20 m',
    selectedUnitLabel: (name, ap, maxAp) => `Active: ${name} (${Math.round(ap)}/${maxAp} AP)`,
    clickToSelect: 'Click any blue squad badge to deploy into 3rd-person view',
  },
  uk: {
    title: 'Штабна тактична карта',
    subtitle: 'Оперативна обстановка в реальному часі',
    floorAll: 'Усі рівні',
    floorGround: 'Земля / 1-й пов.',
    floorUpper: 'Висоти / 2-й пов.',
    legendTitle: 'Умовні позначення',
    legAlly: 'Загін Арденни',
    legEnemy: 'Війська Імперії',
    legTank: 'Бронетехніка',
    legCamp: 'База / КП',
    legEnterable: 'Вхід у будівлю',
    legHighGround: 'Височина / тераса',
    legRail: 'Залізниця / трамвай',
    legWater: 'Річка / прірва',
    legSecret: 'Секрет / схованка',
    hint: 'ЛКМ по бійцю — вибір і перехід у 3-тю особу · Наведення — розрахунок маршруту та AP · Колесо / перетягування — масштаб',
    return3D: 'До 3D-камери [M / Esc]',
    resetView: 'Скинути',
    routePreview: (ap, distM, ok) =>
      ok ? `Маршрут: ~${distM} м · витрата ${ap} AP` : `Маршрут недоступний (~${distM} м)`,
    scaleNote: '1 клітинка ≈ 20 м',
    selectedUnitLabel: (name, ap, maxAp) => `Активний: ${name} (${Math.round(ap)}/${maxAp} AP)`,
    clickToSelect: 'Натисніть синій значок загону для активації',
  },
};

function hashStr(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function drawHatchedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  strokeStyle: string,
  step = 10,
  lineWidth = 1,
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  const maxSpan = w + h;
  for (let d = -h; d < maxSpan; d += step) {
    ctx.moveTo(x + d, y);
    ctx.lineTo(x + d - h, y + h);
  }
  ctx.stroke();
  ctx.restore();
}

/** Draw Valkyria-style 45° golden-ochre hatched frontier band around playable rectangle */
function drawGoldenHatchedBorder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  bandW = 11,
) {
  ctx.save();
  // Soft outer golden glow wash
  ctx.strokeStyle = 'rgba(204, 152, 52, 0.28)';
  ctx.lineWidth = bandW + 6;
  ctx.strokeRect(x - bandW * 0.5, y - bandW * 0.5, w + bandW, h + bandW);

  // Clip strictly to the 4 outer border strips (ring outside playable rect)
  ctx.beginPath();
  ctx.rect(x - bandW, y - bandW, w + bandW * 2, h + bandW * 2);
  ctx.rect(x, y, w, h);
  ctx.clip('evenodd');

  // Warm gold-ochre watercolor wash inside band
  ctx.fillStyle = 'rgba(202, 154, 56, 0.42)';
  ctx.fillRect(x - bandW, y - bandW, w + bandW * 2, h + bandW * 2);

  // Crisp 45-degree diagonal pen hatch strokes
  ctx.strokeStyle = 'rgba(138, 92, 22, 0.72)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  const step = 5.5;
  const totalW = w + bandW * 2;
  const totalH = h + bandW * 2;
  for (let d = -totalH; d < totalW + totalH; d += step) {
    ctx.moveTo(x - bandW + d, y - bandW);
    ctx.lineTo(x - bandW + d - totalH, y - bandW + totalH);
  }
  ctx.stroke();
  ctx.restore();

  // Warm ivory inner bevel highlight + crisp dark sepia ink border
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 248, 226, 0.78)';
  ctx.lineWidth = 2.2;
  ctx.strokeRect(x + 1.2, y + 1.2, Math.max(0, w - 2.4), Math.max(0, h - 2.4));

  ctx.strokeStyle = '#6D4B16';
  ctx.lineWidth = 1.75;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

/** Draw hand-illustrated pitched / mansard architectural roof footprint */
function drawArchitecturalRoof(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number,
  isLandmark: boolean,
  muted = false,
) {
  ctx.save();
  // Soft offset watercolor cast shadow
  if (!muted && w > 5 && h > 5) {
    ctx.fillStyle = 'rgba(54, 42, 28, 0.16)';
    ctx.fillRect(x + 2.5, y + 2.5, w, h);
  }

  // Deterministic subtle roof watercolor tint (stone / muted terracotta / slate)
  const variant = seed % 3;
  if (muted) {
    ctx.fillStyle =
      variant === 0
        ? 'rgba(148, 136, 116, 0.22)'
        : variant === 1
          ? 'rgba(156, 132, 114, 0.20)'
          : 'rgba(136, 134, 126, 0.20)';
  } else if (isLandmark) {
    ctx.fillStyle = '#C6AB7D';
  } else {
    ctx.fillStyle = variant === 0 ? '#D4C5AA' : variant === 1 ? '#D3BFA8' : '#C8C1B4';
  }
  ctx.fillRect(x, y, w, h);

  // Subtle diagonal ink hatching inside roof
  if (w > 12 && h > 12) {
    drawHatchedRect(
      ctx,
      x,
      y,
      w,
      h,
      muted
        ? 'rgba(104, 92, 76, 0.16)'
        : isLandmark
          ? 'rgba(92, 62, 28, 0.34)'
          : 'rgba(96, 82, 64, 0.22)',
      isLandmark ? 7 : 10,
      0.85,
    );
  }

  // Architectural roof ridge / hip lines or courtyard recess
  ctx.strokeStyle = muted
    ? 'rgba(104, 92, 76, 0.34)'
    : isLandmark
      ? 'rgba(72, 48, 22, 0.72)'
      : 'rgba(84, 70, 52, 0.52)';
  ctx.lineWidth = muted ? 0.75 : 0.95;

  if (w >= 26 && h >= 26 && seed % 4 === 0 && !isLandmark) {
    // European block with sunlit interior courtyard cutout
    const padX = Math.max(5, w * 0.24);
    const padY = Math.max(5, h * 0.24);
    ctx.fillStyle = muted ? 'rgba(222, 212, 192, 0.42)' : 'rgba(241, 233, 214, 0.72)';
    ctx.fillRect(x + padX, y + padY, w - padX * 2, h - padY * 2);
    ctx.strokeRect(x + padX, y + padY, w - padX * 2, h - padY * 2);
  } else if (w >= 10 && h >= 10) {
    // Pitched roof ridge beam + 4 hip diagonals
    const inset = Math.min(w, h) * 0.28;
    ctx.beginPath();
    if (w >= h) {
      const rx0 = x + inset;
      const rx1 = x + w - inset;
      const rmid = y + h * 0.5;
      ctx.moveTo(rx0, rmid);
      ctx.lineTo(rx1, rmid);
      ctx.moveTo(x, y);
      ctx.lineTo(rx0, rmid);
      ctx.moveTo(x, y + h);
      ctx.lineTo(rx0, rmid);
      ctx.moveTo(x + w, y);
      ctx.lineTo(rx1, rmid);
      ctx.moveTo(x + w, y + h);
      ctx.lineTo(rx1, rmid);
    } else {
      const ry0 = y + inset;
      const ry1 = y + h - inset;
      const rmid = x + w * 0.5;
      ctx.moveTo(rmid, ry0);
      ctx.lineTo(rmid, ry1);
      ctx.moveTo(x, y);
      ctx.lineTo(rmid, ry0);
      ctx.moveTo(x + w, y);
      ctx.lineTo(rmid, ry0);
      ctx.moveTo(x, y + h);
      ctx.lineTo(rmid, ry1);
      ctx.moveTo(x + w, y + h);
      ctx.lineTo(rmid, ry1);
    }
    ctx.stroke();
  }

  // Crisp exterior ink outline
  ctx.strokeStyle = muted
    ? 'rgba(104, 92, 76, 0.42)'
    : isLandmark
      ? '#4A331B'
      : '#5C4D3B';
  ctx.lineWidth = muted ? 0.9 : isLandmark ? 1.9 : 1.3;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

/** Draw organic multi-puff watercolor tree canopy cluster */
function drawTreeCanopyCluster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number,
  muted = false,
) {
  const area = Math.max(1, w * h);
  const count = Math.max(2, Math.min(18, Math.round(area / 260)));
  ctx.save();
  for (let i = 0; i < count; i++) {
    const h1 = (seed + i * 73) % 97;
    const h2 = (seed + i * 131) % 89;
    const cx = x + (0.14 + (h1 / 97) * 0.72) * w;
    const cy = y + (0.14 + (h2 / 89) * 0.72) * h;
    const r = Math.max(3, Math.min(10, Math.min(w, h) * 0.22 + (i % 3) * 1.4));
    // Tiny shadow offset
    ctx.fillStyle = muted ? 'rgba(62, 72, 54, 0.14)' : 'rgba(54, 72, 44, 0.22)';
    ctx.beginPath();
    ctx.arc(cx + 1.5, cy + 1.8, r, 0, Math.PI * 2);
    ctx.fill();
    // Watercolor foliage puff
    ctx.fillStyle = muted
      ? 'rgba(120, 138, 102, 0.26)'
      : i % 2 === 0
        ? 'rgba(118, 152, 96, 0.48)'
        : 'rgba(98, 136, 82, 0.42)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    // Delicate ink arc highlight
    ctx.strokeStyle = muted ? 'rgba(84, 96, 72, 0.30)' : 'rgba(64, 94, 52, 0.48)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI * 0.85, Math.PI * 0.35);
    ctx.stroke();
  }
  ctx.restore();
}

interface LabelRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function tryReserveLabelRect(
  placed: LabelRect[],
  cx: number,
  cy: number,
  w: number,
  h: number,
  pad = 5,
): boolean {
  const rx = cx - w * 0.5 - pad;
  const ry = cy - h * 0.5 - pad;
  const rw = w + pad * 2;
  const rh = h + pad * 2;
  for (const r of placed) {
    if (rx < r.x + r.w && rx + rw > r.x && ry < r.y + r.h && ry + rh > r.y) {
      return false;
    }
  }
  placed.push({ x: rx, y: ry, w: rw, h: rh });
  return true;
}

function drawClassSymbol(
  ctx: CanvasRenderingContext2D,
  unit: BattleUnit,
  cx: number,
  cy: number,
  r: number,
) {
  ctx.save();
  ctx.strokeStyle = '#FAF3E1';
  ctx.fillStyle = '#FAF3E1';
  ctx.lineWidth = Math.max(1.5, r * 0.14);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (unit.isTank) {
    // Stylized armored tank hull + turret glyph
    ctx.fillRect(cx - r * 0.48, cy - r * 0.22, r * 0.96, r * 0.44);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + r * 0.62, cy);
    ctx.stroke();
  } else if (unit.unitClass === 'scout') {
    // Twin chevron (Valkyria scout crest)
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.36, cy + r * 0.18);
    ctx.lineTo(cx, cy - r * 0.26);
    ctx.lineTo(cx + r * 0.36, cy + r * 0.18);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.24, cy + r * 0.38);
    ctx.lineTo(cx, cy + r * 0.04);
    ctx.lineTo(cx + r * 0.24, cy + r * 0.38);
    ctx.stroke();
  } else if (unit.unitClass === 'sniper') {
    // Crosshair reticle
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.52, cy);
    ctx.lineTo(cx + r * 0.52, cy);
    ctx.moveTo(cx, cy - r * 0.52);
    ctx.lineTo(cx, cy + r * 0.52);
    ctx.stroke();
  } else if (unit.unitClass === 'lancer') {
    // Spear / Rocket diamond
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.48);
    ctx.lineTo(cx + r * 0.34, cy + r * 0.38);
    ctx.lineTo(cx, cy + r * 0.16);
    ctx.lineTo(cx - r * 0.34, cy + r * 0.38);
    ctx.closePath();
    ctx.fill();
  } else if (unit.unitClass === 'engineer') {
    // Wrench / Gear cross
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.24, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.24, cy + Math.sin(a) * r * 0.24);
      ctx.lineTo(cx + Math.cos(a) * r * 0.48, cy + Math.sin(a) * r * 0.48);
      ctx.stroke();
    }
  } else {
    // Commander / Shocktrooper: Star / Shield chevron
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.46);
    ctx.lineTo(cx + r * 0.15, cy - r * 0.14);
    ctx.lineTo(cx + r * 0.46, cy - r * 0.1);
    ctx.lineTo(cx + r * 0.22, cy + r * 0.14);
    ctx.lineTo(cx + r * 0.3, cy + r * 0.45);
    ctx.lineTo(cx, cy + r * 0.28);
    ctx.lineTo(cx - r * 0.3, cy + r * 0.45);
    ctx.lineTo(cx - r * 0.22, cy + r * 0.14);
    ctx.lineTo(cx - r * 0.46, cy - r * 0.1);
    ctx.lineTo(cx - r * 0.15, cy - r * 0.14);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function TacticalMap2D({ battle, onSelectUnit, onClose }: TacticalMap2DProps) {
  const { locale, tx } = useI18n();
  const copy = MAP_COPY[locale];

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [zoom, setZoom] = useState(1.0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [floorFilter, setFloorFilter] = useState<FloorFilter>('all');
  const [legendOpen, setLegendOpen] = useState(true);
  const [hoveredUnitId, setHoveredUnitId] = useState<string | null>(null);
  const [previewRoute, setPreviewRoute] = useState<{
    waypoints: { x: number; y: number }[];
    apCost: number;
    distM: number;
    reachable: boolean;
  } | null>(null);

  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, origPanX: 0, origPanY: 0 });

  const activeUnit = useMemo(
    () => battle.units.find((u) => u.id === battle.selectedUnitId && u.alive) ?? null,
    [battle.units, battle.selectedUnitId],
  );

  // Compute screen-to-world and world-to-screen transform (tight 32px margin so battlefield fills viewport generously)
  const getTransform = useCallback(
    (canvasW: number, canvasH: number) => {
      const margin = 32;
      const availW = Math.max(120, canvasW - margin * 2);
      const availH = Math.max(120, canvasH - margin * 2);
      const baseScale = Math.min(availW / battle.width, availH / battle.height);
      const scale = baseScale * zoom;
      const offsetX = (canvasW - battle.width * scale) * 0.5 + pan.x;
      const offsetY = (canvasH - battle.height * scale) * 0.5 + pan.y;
      return { scale, offsetX, offsetY };
    },
    [battle.width, battle.height, zoom, pan.x, pan.y],
  );

  // Render hand-illustrated watercolor parchment staff map onto high-DPI canvas
  const drawMap = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssW = Math.max(320, container.clientWidth);
    const cssH = Math.max(260, container.clientHeight);
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    const isUrbanTheme =
      battle.theme === 'brul_city' ||
      battle.theme === 'eisengrad_capital' ||
      battle.theme === 'osthaven_urban' ||
      battle.theme === 'foundry_dusk' ||
      battle.theme === 'verden_night';
    const isSnowTheme = battle.theme === 'alpine_snow' || battle.theme === 'harbor_coast';
    const isMeadowTheme = battle.theme === 'valley_bridge' || battle.theme === 'iron_bastion';

    // 1. Aged Hand-Drawn Parchment Background with Biome-Matched Watercolor Tint
    const paperGrad = ctx.createRadialGradient(
      cssW * 0.5,
      cssH * 0.46,
      Math.min(cssW, cssH) * 0.1,
      cssW * 0.5,
      cssH * 0.5,
      Math.max(cssW, cssH) * 0.76,
    );
    if (isSnowTheme) {
      paperGrad.addColorStop(0, '#ECEAE2');
      paperGrad.addColorStop(0.66, '#DFDDD4');
      paperGrad.addColorStop(1, '#C5C4BA');
    } else if (isMeadowTheme) {
      paperGrad.addColorStop(0, '#EFE9D6');
      paperGrad.addColorStop(0.68, '#E3DBC2');
      paperGrad.addColorStop(1, '#C9BE9C');
    } else {
      paperGrad.addColorStop(0, '#EFE6D2');
      paperGrad.addColorStop(0.68, '#E2D6BC');
      paperGrad.addColorStop(1, '#C9B896');
    }
    ctx.fillStyle = paperGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    // Deterministic watercolor pigment washes & fine paper fiber streaks
    for (let i = 0; i < 56; i++) {
      const rx = ((i * 197.3) % 100) * 0.01 * cssW;
      const ry = ((i * 311.7) % 100) * 0.01 * cssH;
      const rr = 34 + (i % 6) * 26;
      ctx.fillStyle =
        isSnowTheme && i % 3 === 0
          ? 'rgba(130, 152, 168, 0.045)'
          : isMeadowTheme && i % 3 === 0
            ? 'rgba(122, 146, 98, 0.045)'
            : 'rgba(132, 108, 76, 0.042)';
      ctx.beginPath();
      ctx.arc(rx, ry, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(120, 102, 76, 0.05)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let i = 0; i < 36; i++) {
      const y = ((i * 73.1) % 100) * 0.01 * cssH;
      ctx.moveTo(0, y);
      ctx.lineTo(cssW, y + ((i % 2 === 0 ? 1 : -1) * 14));
    }
    ctx.stroke();

    const { scale, offsetX, offsetY } = getTransform(cssW, cssH);
    const wx = (x: number) => offsetX + x * scale;
    const wy = (y: number) => offsetY + y * scale;
    const mapX0 = wx(0);
    const mapY0 = wy(0);
    const mapW = battle.width * scale;
    const mapH = battle.height * scale;

    // 2. Full-Viewport Off-Map Illustrated Continuation (Dense European city blocks OR Alpine hills & groves)
    ctx.save();
    // Clip strictly OUTSIDE the playable battlefield
    ctx.beginPath();
    ctx.rect(0, 0, cssW, cssH);
    ctx.rect(mapX0, mapY0, mapW, mapH);
    ctx.clip('evenodd');

    if (isUrbanTheme) {
      // Muted continuing street grid & European city blocks with roof ridge lines (matches Ref 3!)
      const cell = Math.max(46, Math.min(76, 210 * scale));
      const startCol = Math.floor(-offsetX / cell) - 1;
      const endCol = Math.ceil((cssW - offsetX) / cell) + 1;
      const startRow = Math.floor(-offsetY / cell) - 1;
      const endRow = Math.ceil((cssH - offsetY) / cell) + 1;

      for (let gx = startCol; gx <= endCol; gx++) {
        for (let gy = startRow; gy <= endRow; gy++) {
          const seed = Math.abs(gx * 73856093 ^ gy * 19349663 ^ hashStr(battle.missionId));
          const bx = offsetX + gx * cell;
          const by = offsetY + gy * cell;
          const alleyGap = 8 + (seed % 7);
          const bw = cell - alleyGap;
          const bh = cell - alleyGap;
          if (bw < 14 || bh < 14) continue;

          if (seed % 9 === 0) {
            // Tiny muted off-map square / park with watercolor tree cluster
            ctx.fillStyle = 'rgba(130, 148, 108, 0.14)';
            ctx.fillRect(bx + 3, by + 3, bw - 2, bh - 2);
            drawTreeCanopyCluster(ctx, bx + 4, by + 4, bw - 4, bh - 4, seed, true);
          } else if (seed % 3 === 0) {
            // Split block into two townhouses
            const splitV = seed % 2 === 0;
            if (splitV) {
              drawArchitecturalRoof(ctx, bx + 2, by + 2, bw * 0.46, bh - 2, seed, false, true);
              drawArchitecturalRoof(
                ctx,
                bx + bw * 0.52,
                by + 2,
                bw * 0.46,
                bh - 2,
                seed + 17,
                false,
                true,
              );
            } else {
              drawArchitecturalRoof(ctx, bx + 2, by + 2, bw - 2, bh * 0.45, seed, false, true);
              drawArchitecturalRoof(
                ctx,
                bx + 2,
                by + bh * 0.52,
                bw - 2,
                bh * 0.46,
                seed + 29,
                false,
                true,
              );
            }
          } else {
            drawArchitecturalRoof(ctx, bx + 2, by + 2, bw - 2, bh - 2, seed, false, true);
          }
        }
      }
    } else {
      // Alpine / Highland / Coastal / Trench off-map watercolor hills, contours, boulders & tree groves (Refs 1 & 2!)
      const mSeed = hashStr(battle.missionId);
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2 + (mSeed % 10) * 0.1;
        const distX = mapW * 0.62 + ((i * 53) % 90);
        const distY = mapH * 0.62 + ((i * 41) % 80);
        const hx = mapX0 + mapW * 0.5 + Math.cos(ang) * distX;
        const hy = mapY0 + mapH * 0.5 + Math.sin(ang) * distY;
        const rx = 55 + ((i * 31) % 65);
        const ry = 38 + ((i * 23) % 45);
        ctx.fillStyle = isSnowTheme ? 'rgba(136, 152, 166, 0.14)' : 'rgba(138, 126, 98, 0.14)';
        ctx.strokeStyle = 'rgba(104, 92, 74, 0.24)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(hx, hy, rx, ry, (i % 5) * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(hx, hy, rx * 0.64, ry * 0.64, (i % 5) * 0.35, 0, Math.PI * 2);
        ctx.stroke();
        if (i % 2 === 0) {
          drawTreeCanopyCluster(ctx, hx - rx * 0.5, hy - ry * 0.5, rx, ry, mSeed + i * 19, true);
        }
      }
    }
    ctx.restore();

    // 3. Playable Battlefield Brighter Illuminated Parchment Interior
    ctx.fillStyle = isSnowTheme ? '#F6F4EC' : '#F6EEDC';
    ctx.fillRect(mapX0, mapY0, mapW, mapH);

    // Subtle biome watercolor wash spots inside playable area
    ctx.save();
    ctx.beginPath();
    ctx.rect(mapX0, mapY0, mapW, mapH);
    ctx.clip();
    const mapSeed = hashStr(battle.missionId);
    for (let i = 0; i < 18; i++) {
      const fx = mapX0 + (((mapSeed + i * 137) % 100) / 100) * mapW;
      const fy = mapY0 + (((mapSeed + i * 251) % 100) / 100) * mapH;
      const fr = (50 + (i % 4) * 35) * Math.max(0.5, scale * 2.5);
      ctx.fillStyle = isSnowTheme
        ? 'rgba(176, 198, 212, 0.08)'
        : isMeadowTheme
          ? 'rgba(154, 178, 120, 0.085)'
          : 'rgba(186, 164, 124, 0.065)';
      ctx.beginPath();
      ctx.arc(fx, fy, fr, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4a. Parks, Plazas & District Watercolor Washes
    for (const d of battle.districts ?? []) {
      if (!d.w || !d.h) continue;
      const dx = wx(d.x);
      const dy = wy(d.y);
      const dw = d.w * scale;
      const dh = d.h * scale;
      if (d.kind === 'park') {
        ctx.fillStyle = 'rgba(136, 172, 114, 0.28)';
        ctx.fillRect(dx, dy, dw, dh);
        drawHatchedRect(ctx, dx, dy, dw, dh, 'rgba(84, 124, 68, 0.22)', 12, 0.9);
        drawTreeCanopyCluster(ctx, dx, dy, dw, dh, hashStr(d.id), false);
      } else if (d.kind === 'plaza') {
        ctx.fillStyle = 'rgba(224, 212, 186, 0.56)';
        ctx.fillRect(dx, dy, dw, dh);
        ctx.strokeStyle = 'rgba(128, 108, 78, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(dx, dy, dw, dh);
        // Subtle radial cobblestone plaza ring
        ctx.strokeStyle = 'rgba(136, 116, 86, 0.25)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(dx + dw * 0.5, dy + dh * 0.5, Math.min(dw, dh) * 0.28, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 4b. Plateaus / High Ground Elevation Tiers (Contours + Perimeter Slope Hachures)
    const plateaus = battle.obstacles
      .filter((o) => o.kind === 'plateau' && !o.destroyed)
      .sort((a, b) => (a.elevationLevel ?? 1) - (b.elevationLevel ?? 1));
    for (const p of plateaus) {
      const lvl = p.elevationLevel ?? 1;
      const px = wx(p.x);
      const py = wy(p.y);
      const pw = p.w * scale;
      const ph = p.h * scale;
      // Soft drop shadow along south-east cliff edge
      ctx.fillStyle = 'rgba(84, 62, 34, 0.14)';
      ctx.fillRect(px + 3, py + 3, pw, ph);
      // Warm tiered elevation wash
      ctx.fillStyle =
        lvl >= 2 ? 'rgba(184, 150, 102, 0.36)' : 'rgba(206, 180, 134, 0.26)';
      ctx.fillRect(px, py, pw, ph);
      // Double topographic contour border
      ctx.strokeStyle = lvl >= 2 ? '#735326' : '#947442';
      ctx.lineWidth = Math.max(1.4, 2.0 * scale);
      ctx.strokeRect(px, py, pw, ph);
      if (pw > 16 && ph > 16) {
        ctx.strokeStyle = 'rgba(124, 93, 50, 0.34)';
        ctx.lineWidth = 0.9;
        ctx.strokeRect(px + 4, py + 4, pw - 8, ph - 8);
      }
      // All-4-side slope hachure ticks
      ctx.strokeStyle = 'rgba(110, 80, 38, 0.55)';
      ctx.lineWidth = 1;
      const tickStep = Math.max(7, 22 * scale);
      ctx.beginPath();
      for (let txp = px + 4; txp < px + pw - 4; txp += tickStep) {
        ctx.moveTo(txp, py);
        ctx.lineTo(txp, py + 5);
        ctx.moveTo(txp, py + ph);
        ctx.lineTo(txp, py + ph - 5);
      }
      for (let typ = py + 4; typ < py + ph - 4; typ += tickStep) {
        ctx.moveTo(px, typ);
        ctx.lineTo(px + 5, typ);
        ctx.moveTo(px + pw, typ);
        ctx.lineTo(px + pw - 5, typ);
      }
      ctx.stroke();
    }

    // 4c. Authored Roads, Boulevards, Alleys, Tramlines & Railways
    for (const road of battle.roads ?? []) {
      if (road.points.length < 2) continue;
      ctx.save();
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'round';
      const rw = Math.max(3, road.width * scale);

      if (road.kind === 'rail_line') {
        // Railway gravel ballast + timber cross-ties + twin steel ink rails (Ref 1!)
        ctx.strokeStyle = 'rgba(128, 118, 102, 0.42)';
        ctx.lineWidth = rw;
        ctx.beginPath();
        road.points.forEach((pt, idx) =>
          idx === 0 ? ctx.moveTo(wx(pt.x), wy(pt.y)) : ctx.lineTo(wx(pt.x), wy(pt.y)),
        );
        ctx.stroke();

        ctx.strokeStyle = '#5B5146';
        ctx.lineWidth = Math.max(2, rw * 0.58);
        ctx.setLineDash([2.2, 4.2]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = '#3B342C';
        ctx.lineWidth = 1.3;
        ctx.stroke();
      } else {
        // Soft curb stroke first
        ctx.strokeStyle = 'rgba(118, 98, 70, 0.44)';
        ctx.lineWidth = rw + 2.2;
        ctx.beginPath();
        road.points.forEach((pt, idx) =>
          idx === 0 ? ctx.moveTo(wx(pt.x), wy(pt.y)) : ctx.lineTo(wx(pt.x), wy(pt.y)),
        );
        ctx.stroke();

        // Warm pale cobblestone / macadam road fill
        ctx.strokeStyle =
          road.kind === 'boulevard'
            ? '#E6DAC2'
            : road.kind === 'street'
              ? '#EAE0CA'
              : road.kind === 'alley'
                ? '#EDE5D2'
                : '#DDD0B4';
        ctx.lineWidth = rw;
        ctx.stroke();

        // Subtle centerline seam or tram track
        if (road.kind === 'tram_line' || (road.kind === 'boulevard' && battle.theme === 'eisengrad_capital')) {
          ctx.strokeStyle = 'rgba(66, 62, 60, 0.56)';
          ctx.lineWidth = 1.1;
          ctx.setLineDash([6, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (road.kind === 'boulevard') {
          ctx.strokeStyle = 'rgba(148, 128, 98, 0.35)';
          ctx.lineWidth = 0.85;
          ctx.setLineDash([8, 6]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      ctx.restore();
    }

    // 4d. Water, Rivers, Canals & Chasms (Watercolor ripples + shoreline contours)
    for (const o of battle.obstacles) {
      if (o.destroyed) continue;
      if (o.kind !== 'water' && o.kind !== 'chasm') continue;
      const ox = wx(o.x);
      const oy = wy(o.y);
      const ow = o.w * scale;
      const oh = o.h * scale;
      if (o.kind === 'water') {
        ctx.fillStyle = 'rgba(122, 168, 194, 0.55)';
        ctx.fillRect(ox, oy, ow, oh);
        // Lighter shallow shoreline rim
        ctx.strokeStyle = 'rgba(188, 222, 236, 0.65)';
        ctx.lineWidth = 3;
        ctx.strokeRect(ox + 2, oy + 2, Math.max(0, ow - 4), Math.max(0, oh - 4));
        // Hand-inked wave ripple lines
        ctx.save();
        ctx.beginPath();
        ctx.rect(ox, oy, ow, oh);
        ctx.clip();
        ctx.strokeStyle = 'rgba(54, 102, 132, 0.38)';
        ctx.lineWidth = 1;
        const stepY = Math.max(8, 22 * scale);
        for (let wy0 = oy + 6; wy0 < oy + oh - 4; wy0 += stepY) {
          ctx.beginPath();
          for (let wx0 = ox + 4; wx0 < ox + ow - 6; wx0 += 14) {
            ctx.moveTo(wx0, wy0);
            ctx.quadraticCurveTo(wx0 + 4, wy0 - 2, wx0 + 8, wy0);
          }
          ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = '#3F6F8A';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(ox, oy, ow, oh);
      } else {
        ctx.fillStyle = 'rgba(58, 50, 44, 0.60)';
        ctx.fillRect(ox, oy, ow, oh);
        drawHatchedRect(ctx, ox, oy, ow, oh, 'rgba(32, 24, 18, 0.55)', 7, 1.15);
        ctx.strokeStyle = '#362C24';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(ox, oy, ow, oh);
      }
    }

    // 4e. Bridges & Ramps (drawn ABOVE water & chasms!)
    for (const o of battle.obstacles) {
      if (o.destroyed) continue;
      if (o.kind === 'bridge') {
        const ox = wx(o.x);
        const oy = wy(o.y);
        const ow = o.w * scale;
        const oh = o.h * scale;
        ctx.fillStyle = 'rgba(42, 34, 24, 0.18)';
        ctx.fillRect(ox + 2, oy + 3, ow, oh);
        ctx.fillStyle = '#EAE0C8';
        ctx.fillRect(ox, oy, ow, oh);
        ctx.strokeStyle = '#56422C';
        ctx.lineWidth = 2.0;
        ctx.strokeRect(ox, oy, ow, oh);
        // Stone parapet edges
        ctx.strokeStyle = 'rgba(130, 104, 70, 0.55)';
        ctx.lineWidth = 1;
        ctx.strokeRect(ox + 2.5, oy + 2.5, Math.max(0, ow - 5), Math.max(0, oh - 5));
      } else if (o.kind === 'ramp') {
        const ox = wx(o.x);
        const oy = wy(o.y);
        const ow = o.w * scale;
        const oh = o.h * scale;
        ctx.fillStyle = 'rgba(220, 196, 148, 0.78)';
        ctx.fillRect(ox, oy, ow, oh);
        // Subtle stair / slope tread strokes
        ctx.strokeStyle = 'rgba(112, 82, 38, 0.45)';
        ctx.lineWidth = 0.9;
        const horizontal = o.rampDir === 'east' || o.rampDir === 'west';
        ctx.beginPath();
        if (horizontal) {
          for (let sx = ox + 5; sx < ox + ow - 4; sx += 5) {
            ctx.moveTo(sx, oy + 2);
            ctx.lineTo(sx, oy + oh - 2);
          }
        } else {
          for (let sy = oy + 5; sy < oy + oh - 4; sy += 5) {
            ctx.moveTo(ox + 2, sy);
            ctx.lineTo(ox + ow - 2, sy);
          }
        }
        ctx.stroke();
        ctx.strokeStyle = '#755628';
        ctx.lineWidth = 1.3;
        ctx.strokeRect(ox, oy, ow, oh);
        // Ascending slope chevron
        const cx = ox + ow * 0.5;
        const cy = oy + oh * 0.5;
        const dirAngle =
          o.rampDir === 'east'
            ? 0
            : o.rampDir === 'west'
              ? Math.PI
              : o.rampDir === 'south'
                ? Math.PI / 2
                : -Math.PI / 2;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(dirAngle);
        ctx.strokeStyle = '#4E3818';
        ctx.lineWidth = 1.7;
        const sz = Math.min(ow, oh) * 0.26;
        ctx.beginPath();
        ctx.moveTo(-sz, -sz * 0.7);
        ctx.lineTo(sz * 0.55, 0);
        ctx.lineTo(-sz, sz * 0.7);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4f. Grass, Trenches, Sandbags, Walls, Towers & Detailed Architectural Buildings
    for (const o of battle.obstacles) {
      if (
        o.kind === 'plateau' ||
        o.kind === 'water' ||
        o.kind === 'chasm' ||
        o.kind === 'bridge' ||
        o.kind === 'ramp'
      ) {
        continue;
      }
      const ox = wx(o.x);
      const oy = wy(o.y);
      const ow = Math.max(2, o.w * scale);
      const oh = Math.max(2, o.h * scale);
      const elev = o.elevationLevel ?? 0;

      if (floorFilter === 'ground' && elev >= 1) continue;
      if (floorFilter === 'upper' && elev === 0 && !o.enterable && o.kind !== 'tower') continue;

      if (o.destroyed) {
        ctx.save();
        ctx.fillStyle = 'rgba(138, 114, 86, 0.16)';
        ctx.fillRect(ox, oy, ow, oh);
        ctx.strokeStyle = 'rgba(115, 92, 68, 0.48)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(ox, oy, ow, oh);
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + ow, oy + oh);
        ctx.moveTo(ox + ow, oy);
        ctx.lineTo(ox, oy + oh);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      if (o.kind === 'grass') {
        ctx.fillStyle = 'rgba(122, 158, 96, 0.30)';
        ctx.fillRect(ox, oy, ow, oh);
        drawTreeCanopyCluster(ctx, ox, oy, ow, oh, hashStr(o.id), false);
      } else if (o.kind === 'trench') {
        ctx.fillStyle = 'rgba(136, 114, 86, 0.44)';
        ctx.fillRect(ox, oy, ow, oh);
        ctx.strokeStyle = '#6E5538';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(ox, oy, ow, oh);
      } else if (
        o.kind === 'sandbag' ||
        o.kind === 'fence' ||
        o.kind === 'crate' ||
        o.kind === 'barrel'
      ) {
        ctx.fillStyle = o.explosive ? '#C64C35' : '#AE8E5E';
        ctx.fillRect(ox, oy, ow, oh);
        ctx.strokeStyle = '#4E3C26';
        ctx.lineWidth = 1;
        ctx.strokeRect(ox, oy, ow, oh);
      } else if (o.kind === 'rail') {
        ctx.fillStyle = 'rgba(115, 108, 100, 0.45)';
        ctx.fillRect(ox, oy, ow, oh);
        ctx.strokeStyle = '#4A433C';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(ox, oy, ow, oh);
      } else if (o.kind === 'wall') {
        ctx.fillStyle = '#8F8270';
        ctx.fillRect(ox, oy, ow, oh);
        ctx.strokeStyle = '#463C30';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(ox, oy, ow, oh);
      } else if (o.kind === 'tower') {
        ctx.fillStyle = 'rgba(54, 42, 28, 0.2)';
        ctx.fillRect(ox + 2.5, oy + 2.5, ow, oh);
        ctx.fillStyle = '#BFA373';
        ctx.fillRect(ox, oy, ow, oh);
        ctx.strokeStyle = '#46341E';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(ox, oy, ow, oh);
        if (ow > 8 && oh > 8) {
          ctx.strokeStyle = 'rgba(84, 62, 34, 0.55)';
          ctx.lineWidth = 1;
          ctx.strokeRect(ox + 3, oy + 3, ow - 6, oh - 6);
        }
        // Crisp ladder rungs symbol on ladderSide (matches Refs 1 & 3!)
        if (o.ladderSide) {
          const lx =
            o.ladderSide === 'west'
              ? ox - 6
              : o.ladderSide === 'east'
                ? ox + ow + 1
                : ox + ow * 0.5 - 2.5;
          const ly =
            o.ladderSide === 'north'
              ? oy - 6
              : o.ladderSide === 'south'
                ? oy + oh + 1
                : oy + oh * 0.5 - 3;
          ctx.fillStyle = '#FAF3E1';
          ctx.fillRect(lx - 0.5, ly - 0.5, 6, 7);
          ctx.strokeStyle = '#241B12';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(lx + 0.5, ly);
          ctx.lineTo(lx + 0.5, ly + 6);
          ctx.moveTo(lx + 4.5, ly);
          ctx.lineTo(lx + 4.5, ly + 6);
          ctx.moveTo(lx + 0.5, ly + 2);
          ctx.lineTo(lx + 4.5, ly + 2);
          ctx.moveTo(lx + 0.5, ly + 4.2);
          ctx.lineTo(lx + 4.5, ly + 4.2);
          ctx.stroke();
        }
      } else if (o.kind === 'building') {
        if (o.enterable) {
          // Enterable building floorplan cutout + masonry walls + amber doorway badge
          ctx.fillStyle = 'rgba(54, 42, 28, 0.16)';
          ctx.fillRect(ox + 2.5, oy + 2.5, ow, oh);
          ctx.fillStyle = '#FAF3E3';
          ctx.fillRect(ox, oy, ow, oh);
          ctx.strokeStyle = '#684B28';
          ctx.lineWidth = 2.2;
          ctx.strokeRect(ox, oy, ow, oh);
          if (ow > 10 && oh > 10) {
            ctx.strokeStyle = 'rgba(182, 132, 54, 0.65)';
            ctx.lineWidth = 1;
            ctx.strokeRect(ox + 3, oy + 3, ow - 6, oh - 6);
          }
          // Doorway amber marker
          const door = getBuildingDoorway(o);
          ctx.fillStyle = '#D48C24';
          ctx.strokeStyle = '#3B2810';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(wx(door.outsideX), wy(door.outsideY), Math.max(3.2, 4.8 * scale), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          // Hand-illustrated pitched/mansard European building roof
          drawArchitecturalRoof(ctx, ox, oy, ow, oh, hashStr(o.id), Boolean(o.isLandmark), false);
        }
      }
    }

    // 4g. Live Shell Craters
    for (const cr of battle.craters ?? []) {
      ctx.save();
      ctx.strokeStyle = 'rgba(78, 58, 42, 0.58)';
      ctx.fillStyle = 'rgba(92, 72, 54, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(wx(cr.x), wy(cr.y), Math.max(3, cr.radius * scale), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 4h. Tactical Curved Ink Arrows (Ref 1 & Ref 3 strategic flow arrows)
    for (const arrow of battle.tacticalArrows ?? []) {
      if (arrow.points.length < 2) continue;
      ctx.save();
      ctx.strokeStyle =
        arrow.color === 'imperial'
          ? 'rgba(148, 46, 46, 0.42)'
          : arrow.color === 'neutral'
            ? 'rgba(92, 82, 68, 0.40)'
            : 'rgba(56, 86, 118, 0.44)';
      ctx.fillStyle = ctx.strokeStyle;
      ctx.lineWidth = Math.max(3, 13 * scale);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (arrow.dashed) ctx.setLineDash([10, 8]);
      ctx.beginPath();
      arrow.points.forEach((pt, idx) =>
        idx === 0 ? ctx.moveTo(wx(pt.x), wy(pt.y)) : ctx.lineTo(wx(pt.x), wy(pt.y)),
      );
      ctx.stroke();
      ctx.setLineDash([]);
      const pPrev = arrow.points[arrow.points.length - 2];
      const pEnd = arrow.points[arrow.points.length - 1];
      const ang = Math.atan2(pEnd.y - pPrev.y, pEnd.x - pPrev.x);
      const headLen = Math.max(10, 30 * scale);
      ctx.translate(wx(pEnd.x), wy(pEnd.y));
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(headLen * 0.55, 0);
      ctx.lineTo(-headLen * 0.55, -headLen * 0.48);
      ctx.lineTo(-headLen * 0.28, 0);
      ctx.lineTo(-headLen * 0.55, headLen * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore(); // end playable interior clip

    // 5. Signature Diagonal 45° Golden-Ochre Hatched Playable Frontier (Matches Refs 1, 2 & 3!)
    drawGoldenHatchedBorder(ctx, mapX0, mapY0, mapW, mapH, 11);

    // 6. Fine Military Coordinate Grid & Alphanumeric Margin Indices (01..N, A..H)
    ctx.save();
    const gridWorldStep = 250; // 250 px = 20 m
    ctx.strokeStyle = 'rgba(62, 52, 38, 0.19)';
    ctx.lineWidth = 0.8;
    ctx.fillStyle = 'rgba(58, 46, 32, 0.78)';
    ctx.font = '700 9.5px ui-monospace, SFMono-Regular, monospace';
    let colIdx = 1;
    for (let gx = 0; gx <= battle.width + 1; gx += gridWorldStep) {
      const sx = wx(Math.min(gx, battle.width));
      ctx.beginPath();
      ctx.moveTo(sx, mapY0 - 15);
      ctx.lineTo(sx, mapY0 + mapH + 15);
      ctx.stroke();
      if (gx < battle.width - 80) {
        ctx.fillText(String(colIdx).padStart(2, '0'), sx + 4, mapY0 - 13);
        colIdx++;
      }
    }
    let rowIdx = 0;
    for (let gy = 0; gy <= battle.height + 1; gy += gridWorldStep) {
      const sy = wy(Math.min(gy, battle.height));
      ctx.beginPath();
      ctx.moveTo(mapX0 - 18, sy);
      ctx.lineTo(mapX0 + mapW + 18, sy);
      ctx.stroke();
      if (gy < battle.height - 80) {
        const rowChar = String.fromCharCode(65 + (rowIdx % 26));
        ctx.fillText(rowChar, mapX0 - 22, sy + 11);
        rowIdx++;
      }
    }
    ctx.restore();

    // Anti-overlap screen-space label registry (guarantees ZERO colliding text labels & unit medallions!)
    const placedLabelRects: LabelRect[] = [];
    for (const u of battle.units) {
      if (!u.alive) continue;
      const ux = wx(u.x);
      const uy = wy(u.y);
      const r = u.isTank ? 22 : 19;
      placedLabelRects.push({ x: ux - r, y: uy - r, w: r * 2, h: r * 2 });
    }

    // 7. Secret Caches (undiscovered brass diamond)
    for (const s of battle.secrets ?? []) {
      if (s.discovered) continue;
      const sx = wx(s.x);
      const sy = wy(s.y);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#EAB844';
      ctx.strokeStyle = '#4B3310';
      ctx.lineWidth = 1.4;
      ctx.fillRect(-5, -5, 10, 10);
      ctx.strokeRect(-5, -5, 10, 10);
      ctx.restore();
    }

    // 8. Base Camps & Objectives (Priority 1 Labels + Flag Squares matching Refs 1, 2 & 3)
    for (const camp of battle.camps) {
      const cx = wx(camp.x);
      const cy = wy(camp.y);
      const rad = Math.max(12, camp.radius * scale);
      ctx.save();
      ctx.strokeStyle =
        camp.owner === 'ardenna'
          ? 'rgba(30, 82, 140, 0.58)'
          : 'rgba(155, 38, 38, 0.65)';
      ctx.fillStyle =
        camp.owner === 'ardenna'
          ? 'rgba(42, 102, 168, 0.14)'
          : 'rgba(166, 46, 44, 0.15)';
      ctx.lineWidth = camp.isObjective ? 2.2 : 1.4;
      ctx.setLineDash(camp.isObjective ? [] : [5, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      const sq = camp.isObjective ? 12 : 9.5;
      ctx.fillStyle = 'rgba(26, 20, 14, 0.30)';
      ctx.fillRect(cx - sq + 1.5, cy - sq + 2, sq * 2, sq * 2);

      ctx.fillStyle = camp.owner === 'ardenna' ? '#1E528C' : '#962426';
      ctx.strokeStyle = camp.isObjective ? '#F5D576' : '#FAF1DC';
      ctx.lineWidth = camp.isObjective ? 2.4 : 1.6;
      ctx.fillRect(cx - sq, cy - sq, sq * 2, sq * 2);
      ctx.strokeRect(cx - sq, cy - sq, sq * 2, sq * 2);

      // Flag icon inside square
      ctx.strokeStyle = '#FAF2DE';
      ctx.fillStyle = '#FAF2DE';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - 4, cy + 5);
      ctx.lineTo(cx - 4, cy - 5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 4, cy - 5);
      ctx.lineTo(cx + 5, cy - 2);
      ctx.lineTo(cx - 4, cy + 1);
      ctx.closePath();
      ctx.fill();

      // Camp caption with parchment halo + collision-aware placement (below or above flag if unit sits below)
      const campLabel = tx(camp.name);
      ctx.font = '700 10.5px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lw = ctx.measureText(campLabel).width + 8;
      let ly = cy + sq + 12;
      if (!tryReserveLabelRect(placedLabelRects, cx, ly, lw, 13, 3)) {
        const altAbove = cy - sq - 12;
        if (tryReserveLabelRect(placedLabelRects, cx, altAbove, lw, 13, 3)) {
          ly = altAbove;
        } else {
          ly = cy + sq + 24;
          placedLabelRects.push({
            x: cx - lw * 0.5 - 3,
            y: ly - 9.5,
            w: lw + 6,
            h: 19,
          });
        }
      }
      ctx.fillStyle = 'rgba(246, 238, 220, 0.88)';
      ctx.fillRect(cx - lw * 0.5, ly - 6.5, lw, 13);
      ctx.fillStyle = '#241B12';
      ctx.fillText(campLabel, cx, ly + 0.5);
      ctx.restore();
    }

    // 9. Road-Aligned Italic Street & Railway Calligraphy (Priority 2 Labels — matches Ref 3 "City Hall Street"!)
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const streetFontSize = Math.max(10, Math.min(14, Math.round(11.5 * Math.sqrt(zoom))));
    ctx.font = `italic 700 ${streetFontSize}px Georgia, "Times New Roman", serif`;
    for (const road of battle.roads ?? []) {
      if (!road.label || road.points.length < 2) continue;
      // Find longest straight segment in screen space
      let bestLen = 0;
      let bestMidX = 0;
      let bestMidY = 0;
      let bestAng = 0;
      for (let i = 0; i < road.points.length - 1; i++) {
        const ax = wx(road.points[i].x);
        const ay = wy(road.points[i].y);
        const bx = wx(road.points[i + 1].x);
        const by = wy(road.points[i + 1].y);
        const segLen = Math.hypot(bx - ax, by - ay);
        if (segLen > bestLen) {
          bestLen = segLen;
          bestMidX = (ax + bx) * 0.5;
          bestMidY = (ay + by) * 0.5;
          bestAng = Math.atan2(by - ay, bx - ax);
        }
      }
      if (bestLen < 56) continue;
      // Keep text always readable upright
      if (bestAng > Math.PI * 0.5) bestAng -= Math.PI;
      if (bestAng < -Math.PI * 0.5) bestAng += Math.PI;
      const roadLabel = tx(road.label);
      const tw = ctx.measureText(roadLabel).width;
      const cosA = Math.abs(Math.cos(bestAng));
      const sinA = Math.abs(Math.sin(bestAng));
      const boxW = tw * cosA + streetFontSize * sinA;
      const boxH = tw * sinA + streetFontSize * cosA;
      if (!tryReserveLabelRect(placedLabelRects, bestMidX, bestMidY, boxW, boxH, 4)) continue;

      ctx.save();
      ctx.translate(bestMidX, bestMidY);
      ctx.rotate(bestAng);
      ctx.strokeStyle = 'rgba(246, 238, 220, 0.88)';
      ctx.lineWidth = 3.2;
      ctx.strokeText(roadLabel, 0, 0);
      ctx.fillStyle = road.kind === 'rail_line' ? '#3B342C' : '#4C3D2B';
      ctx.fillText(roadLabel, 0, 0);
      ctx.restore();
    }
    ctx.restore();

    // 10. Italic Serif District & Landmark Calligraphy (Priority 3 Labels with zero-overlap placement!)
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const d of battle.districts ?? []) {
      const worldCx = d.w ? d.x + d.w * 0.5 : d.x;
      const worldCy = d.h ? d.y + d.h * 0.5 : d.y;
      const labelText = tx(d.name);
      const overlapsSameCamp = battle.camps.some(
        (c) => tx(c.name) === labelText && Math.hypot(c.x - worldCx, c.y - worldCy) < 240,
      );
      if (overlapsSameCamp) continue;
      const lx = wx(worldCx);
      const lyBase = wy(worldCy);
      const fontSize = Math.max(11, Math.min(16, Math.round(12.5 * Math.sqrt(zoom))));
      ctx.font = `italic 700 ${fontSize}px Georgia, "Times New Roman", serif`;
      const tw = ctx.measureText(labelText).width;
      const th = fontSize + 4;

      // Try center, then slight vertical offsets so dense districts never collide
      let placedY: number | null = null;
      for (const dyOff of [0, -16, 16, -30, 30]) {
        if (tryReserveLabelRect(placedLabelRects, lx, lyBase + dyOff, tw, th, 4)) {
          placedY = lyBase + dyOff;
          break;
        }
      }
      if (placedY === null) continue;

      ctx.strokeStyle = 'rgba(246, 238, 220, 0.86)';
      ctx.lineWidth = 3.4;
      ctx.strokeText(labelText, lx, placedY);
      ctx.fillStyle =
        d.kind === 'high_place'
          ? '#6E4C1E'
          : d.kind === 'water'
            ? '#2A5975'
            : '#3A2E20';
      ctx.fillText(labelText, lx, placedY);
    }
    ctx.restore();

    // 11. Interactive Route Preview Path + AP Cost
    if (previewRoute && previewRoute.waypoints.length >= 2) {
      ctx.save();
      ctx.strokeStyle = previewRoute.reachable ? '#1F6BA8' : '#B8322E';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      previewRoute.waypoints.forEach((pt, idx) =>
        idx === 0 ? ctx.moveTo(wx(pt.x), wy(pt.y)) : ctx.lineTo(wx(pt.x), wy(pt.y)),
      );
      ctx.stroke();
      ctx.setLineDash([]);
      const end = previewRoute.waypoints[previewRoute.waypoints.length - 1];
      ctx.fillStyle = previewRoute.reachable ? '#1F6BA8' : '#B8322E';
      ctx.beginPath();
      ctx.arc(wx(end.x), wy(end.y), 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 12. Unit Badges (Ardenna Cobalt / Imperial Crimson Circular Class Medallions + Facing Triangles!)
    for (const u of battle.units) {
      if (!u.alive) continue;
      if (floorFilter === 'ground' && u.elevation >= 1) continue;
      if (floorFilter === 'upper' && u.elevation === 0 && (u.buildingFloor ?? 0) === 0) continue;

      const ux = wx(u.x);
      const uy = wy(u.y);
      const isSelected = u.id === battle.selectedUnitId;
      const isHovered = u.id === hoveredUnitId;
      const baseR = u.isTank ? 14 : u.isBoss ? 13 : 11;
      const r = baseR * (isSelected ? 1.18 : isHovered ? 1.1 : 1.0);

      ctx.save();

      // Facing directional pointer triangle outside medallion
      ctx.save();
      ctx.translate(ux, uy);
      ctx.rotate(u.facing);
      ctx.fillStyle = isSelected ? '#F5D67A' : u.faction === 'ardenna' ? '#1B4B82' : '#942224';
      ctx.strokeStyle = '#FAF2DE';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(r + 7.5, 0);
      ctx.lineTo(r - 1, -5);
      ctx.lineTo(r - 1, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Soft parchment drop shadow
      ctx.fillStyle = 'rgba(26, 20, 14, 0.34)';
      ctx.beginPath();
      ctx.arc(ux + 1.6, uy + 2.2, r, 0, Math.PI * 2);
      ctx.fill();

      // Main circular class medallion
      ctx.fillStyle = u.faction === 'ardenna' ? '#1C4E86' : '#962326';
      ctx.strokeStyle = isSelected
        ? '#F8DC7C'
        : u.isBoss
          ? '#F2B94B'
          : '#F7EFE0';
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.beginPath();
      ctx.arc(ux, uy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawClassSymbol(ctx, u, ux, uy, r);

      // Compact HP bar underneath medallion
      const hpRatio = Math.max(0, Math.min(1, u.hp / Math.max(1, u.maxHp)));
      const barW = r * 1.7;
      ctx.fillStyle = 'rgba(22, 18, 14, 0.8)';
      ctx.fillRect(ux - barW * 0.5, uy + r + 3, barW, 3.5);
      ctx.fillStyle = u.faction === 'ardenna' ? '#6FE09B' : '#F2796E';
      ctx.fillRect(ux - barW * 0.5, uy + r + 3, barW * hpRatio, 3.5);

      // Elevation badge if elevated
      if (u.elevation >= 1 || (u.buildingFloor ?? 0) >= 1) {
        ctx.fillStyle = '#2B2217';
        ctx.fillRect(ux + r - 6, uy - r - 5, 16, 11);
        ctx.fillStyle = '#F7DC88';
        ctx.font = '700 8px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`+${u.elevation}`, ux + r + 2, uy - r + 3);
      }

      if (isSelected || isHovered || u.isBoss || u.isTank) {
        const shortName = tx(u.name).split(' ')[0];
        ctx.font = '700 10px ui-sans-serif, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(246, 238, 222, 0.92)';
        ctx.lineWidth = 3;
        ctx.strokeText(shortName, ux, uy - r - 7);
        ctx.fillStyle = '#241B12';
        ctx.fillText(shortName, ux, uy - r - 7);
      }

      ctx.restore();
    }

    ctx.restore();
  }, [battle, floorFilter, getTransform, hoveredUnitId, previewRoute, tx, zoom]);

  useEffect(() => {
    drawMap();
    const onResize = () => drawMap();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [drawMap]);

  // Close with Escape or M
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyM') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const screenToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const { scale, offsetX, offsetY } = getTransform(rect.width, rect.height);
      return {
        x: (sx - offsetX) / scale,
        y: (sy - offsetY) / scale,
        sx,
        sy,
        scale,
      };
    },
    [getTransform],
  );

  const findUnitAtScreen = useCallback(
    (clientX: number, clientY: number): BattleUnit | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const { scale, offsetX, offsetY } = getTransform(rect.width, rect.height);

      let closest: BattleUnit | null = null;
      let bestDist = 20;
      for (const u of battle.units) {
        if (!u.alive) continue;
        const ux = offsetX + u.x * scale;
        const uy = offsetY + u.y * scale;
        const d = Math.hypot(sx - ux, sy - uy);
        if (d < bestDist) {
          bestDist = d;
          closest = u;
        }
      }
      return closest;
    },
    [battle.units, getTransform],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: pan.x,
      origPanY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 4) {
        dragRef.current.moved = true;
      }
      if (dragRef.current.moved) {
        setPan({ x: dragRef.current.origPanX + dx, y: dragRef.current.origPanY + dy });
        return;
      }
    }

    const hitUnit = findUnitAtScreen(e.clientX, e.clientY);
    setHoveredUnitId(hitUnit ? hitUnit.id : null);

    // Live route & AP preview when hovering map with an active friendly unit
    if (activeUnit && !hitUnit) {
      const pt = screenToWorld(e.clientX, e.clientY);
      if (pt && pt.x >= 20 && pt.x <= battle.width - 20 && pt.y >= 20 && pt.y <= battle.height - 20) {
        const res = computeTacticalPath(activeUnit, pt.x, pt.y, battle, {
          cellSize: activeUnit.isTank ? 48 : 40,
          maxExpansions: 2800,
        });
        setPreviewRoute({
          waypoints: res.waypoints,
          apCost: Math.round(res.estimatedApCost),
          distM: Math.round(res.totalDistancePx * 0.08),
          reachable: res.reachable && res.withinCurrentAp,
        });
      } else {
        setPreviewRoute(null);
      }
    } else {
      setPreviewRoute(null);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (wasMoved) return;

    const hit = findUnitAtScreen(e.clientX, e.clientY);
    if (hit && hit.faction === 'ardenna') {
      onSelectUnit(hit.id);
      onClose();
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Math.max(0.65, Math.min(2.8, Number((z * delta).toFixed(2)))));
  };

  return (
    <div
      data-testid="tactical-map-2d-overlay"
      className="fixed inset-0 z-40 bg-[#1B1610]/96 flex flex-col select-none"
    >
      {/* Top Staff Map Header Ribbon */}
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-[#201A13] border-b-2 border-[#C79A4B]/75 text-[#F6EBD4]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 bg-[#2E2418] border border-[#DFB970] flex items-center justify-center shrink-0">
            <MapIcon className="w-4 h-4 text-[#DFB970]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-mono-tabular text-[#DFB970] uppercase tracking-wider">
              <span>{copy.title}</span>
              <span aria-hidden="true">·</span>
              <span>{tx(battle.chapterCode)}</span>
              <span aria-hidden="true">·</span>
              <span>
                {Math.round(battle.width * 0.08)} × {Math.round(battle.height * 0.08)} m
              </span>
            </div>
            <h2 className="font-display text-base md:text-lg font-bold text-[#FAF3E2] truncate">
              {tx(battle.missionTitle)} — {tx(battle.location)}
            </h2>
          </div>
        </div>

        {/* Floor Filter + Zoom + Close */}
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <div className="flex items-center bg-[#18130E] border border-[#8E6F3F]/60">
            <Layers className="w-3.5 h-3.5 text-[#DFB970] ml-2 mr-1" />
            {(
              [
                ['all', copy.floorAll],
                ['ground', copy.floorGround],
                ['upper', copy.floorUpper],
              ] as [FloorFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                data-testid={`tactical-map-floor-${key}`}
                onClick={() => setFloorFilter(key)}
                className={`px-2.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  floorFilter === key
                    ? 'bg-[#2C5680] text-white'
                    : 'text-[#D7C6A5] hover:bg-[#2B231A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center bg-[#18130E] border border-[#8E6F3F]/60">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.65, Number((z * 0.85).toFixed(2))))}
              aria-label="Zoom out"
              className="p-1.5 text-[#DFB970] hover:bg-[#2B231A] cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-[11px] font-mono-tabular text-[#F3EBD8]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.8, Number((z * 1.18).toFixed(2))))}
              aria-label="Zoom in"
              className="p-1.5 text-[#DFB970] hover:bg-[#2B231A] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              title={copy.resetView}
              aria-label={copy.resetView}
              className="p-1.5 border-l border-[#8E6F3F]/45 text-[#DFB970] hover:bg-[#2B231A] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setLegendOpen((o) => !o)}
            className={`px-2.5 py-1.5 text-[11px] font-medium border cursor-pointer flex items-center gap-1.5 ${
              legendOpen
                ? 'bg-[#2D2419] border-[#DFB970] text-[#F9E9C2]'
                : 'bg-[#18130E] border-[#8E6F3F]/60 text-[#D4C3A3]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{copy.legendTitle}</span>
          </button>

          <button
            type="button"
            data-testid="tactical-map-close-btn"
            onClick={onClose}
            className="px-3 py-1.5 bg-[#1D4C7A] hover:bg-[#266099] border border-[#8AC9F8] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>{copy.return3D}</span>
          </button>
        </div>
      </div>

      {/* Main Interactive Parchment Canvas Area */}
      <div ref={containerRef} className="relative flex-1 overflow-hidden">
        <canvas
          ref={canvasRef}
          data-testid="tactical-map-2d-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            dragRef.current.active = false;
            setHoveredUnitId(null);
          }}
          onWheel={handleWheel}
          className="w-full h-full block cursor-grab active:cursor-grabbing"
        />

        {/* Compass Rose & Scale Badge (Top-Left of Parchment) */}
        <div className="pointer-events-none absolute top-3 left-3 bg-[#EFE5CF]/94 border border-[#8D6E3E] px-2.5 py-1.5 text-[#3B2E1E] shadow-md flex items-center gap-2">
          <Compass className="w-4 h-4 text-[#7D5822]" />
          <div className="text-[10px] font-mono-tabular leading-tight">
            <div className="font-bold">N ↑ · {copy.scaleNote}</div>
            <div className="text-[#5F4B32]">
              {activeUnit
                ? copy.selectedUnitLabel(tx(activeUnit.name), activeUnit.ap, activeUnit.maxAp)
                : copy.clickToSelect}
            </div>
          </div>
        </div>

        {/* Route AP Preview Pill (Bottom-Center when hovering terrain) */}
        {previewRoute && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 bg-[#1D1812]/94 border border-[#DFB970] px-3.5 py-1.5 text-xs font-mono-tabular text-[#FAF0D8] shadow-lg">
            {copy.routePreview(previewRoute.apCost, previewRoute.distM, previewRoute.reachable)}
          </div>
        )}

        {/* Collapsible Map Legend Card (Top-Right of Parchment) */}
        {legendOpen && (
          <div className="absolute top-3 right-3 w-56 bg-[#F3E9D4]/95 border-2 border-[#8D6E3E] p-3 text-[#33271A] shadow-xl">
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#6D4D20] border-b border-[#B79A6B] pb-1 mb-2">
              {copy.legendTitle}
            </div>
            <div className="grid grid-cols-1 gap-1.5 text-[11px]">
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded-full bg-[#1C4E86] border border-[#FAF2DE] inline-block shrink-0" />
                <span>{copy.legAlly}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded-full bg-[#962326] border border-[#FAF2DE] inline-block shrink-0" />
                <span>{copy.legEnemy}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 bg-[#962426] border-2 border-[#F5D576] inline-block shrink-0" />
                <span>{copy.legCamp}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 bg-[#F7EFE0] border-2 border-[#6D5231] inline-block shrink-0" />
                <span>{copy.legEnterable}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 bg-[#C9B182] border border-[#7C5D32] inline-block shrink-0" />
                <span>{copy.legHighGround}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-2 bg-[#5B5146] inline-block shrink-0" />
                <span>{copy.legRail}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 bg-[#7EA9C0] border border-[#4B7B94] inline-block shrink-0" />
                <span>{copy.legWater}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 bg-[#EAB844] border border-[#4B3310] rotate-45 inline-block ml-0.5 shrink-0" />
                <span>{copy.legSecret}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Controls Hint Strip */}
      <div className="px-4 py-1.5 bg-[#1B1610] border-t border-[#8E6F3F]/50 text-[11px] font-mono-tabular text-[#D9C8A8] flex items-center justify-between gap-2">
        <span className="truncate">{copy.hint}</span>
        <span className="shrink-0 text-[#DFB970]">{copy.subtitle}</span>
      </div>
    </div>
  );
}
