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

  // Compute screen-to-world and world-to-screen transform
  const getTransform = useCallback(
    (canvasW: number, canvasH: number) => {
      const margin = 52;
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

  // Render hand-drawn parchment tactical map onto high-DPI canvas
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

    // 1. Aged Hand-Drawn Parchment Background (matches Refs 1, 2, 3)
    const paperGrad = ctx.createRadialGradient(
      cssW * 0.5,
      cssH * 0.45,
      Math.min(cssW, cssH) * 0.12,
      cssW * 0.5,
      cssH * 0.5,
      Math.max(cssW, cssH) * 0.72,
    );
    paperGrad.addColorStop(0, '#EFE6D2');
    paperGrad.addColorStop(0.68, '#E4D8BE');
    paperGrad.addColorStop(1, '#CEBE9D');
    ctx.fillStyle = paperGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    // Subtle parchment watercolor wash flecks (deterministic)
    ctx.fillStyle = 'rgba(130, 108, 76, 0.045)';
    for (let i = 0; i < 48; i++) {
      const rx = ((i * 197.3) % 100) * 0.01 * cssW;
      const ry = ((i * 311.7) % 100) * 0.01 * cssH;
      const rr = 30 + (i % 5) * 24;
      ctx.beginPath();
      ctx.arc(rx, ry, rr, 0, Math.PI * 2);
      ctx.fill();
    }

    const { scale, offsetX, offsetY } = getTransform(cssW, cssH);
    const wx = (x: number) => offsetX + x * scale;
    const wy = (y: number) => offsetY + y * scale;
    const mapX0 = wx(0);
    const mapY0 = wy(0);
    const mapW = battle.width * scale;
    const mapH = battle.height * scale;

    // 2. Faded Off-Map Surrounding Context (city blocks / continuing roads & railways like Refs 1 & 3)
    ctx.save();
    ctx.fillStyle = 'rgba(138, 126, 105, 0.14)';
    ctx.strokeStyle = 'rgba(116, 104, 86, 0.22)';
    ctx.lineWidth = 1;
    const outerPad = 90 * scale;
    for (let i = 0; i < 24; i++) {
      const side = i % 4;
      const k = Math.floor(i / 4);
      const frac = (k + 0.5) / 6;
      const bw = (95 + ((i * 37) % 70)) * scale;
      const bh = (75 + ((i * 53) % 60)) * scale;
      let bx = 0;
      let by = 0;
      if (side === 0) {
        bx = mapX0 + frac * mapW - bw * 0.5;
        by = mapY0 - bh - 20 * scale - ((i * 13) % 28) * scale;
      } else if (side === 1) {
        bx = mapX0 + frac * mapW - bw * 0.5;
        by = mapY0 + mapH + 20 * scale + ((i * 13) % 28) * scale;
      } else if (side === 2) {
        bx = mapX0 - bw - 20 * scale - ((i * 13) % 28) * scale;
        by = mapY0 + frac * mapH - bh * 0.5;
      } else {
        bx = mapX0 + mapW + 20 * scale + ((i * 13) % 28) * scale;
        by = mapY0 + frac * mapH - bh * 0.5;
      }
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);
    }
    ctx.restore();

    // 3. Playable Battlefield Brighter Parchment Ground Fill
    ctx.fillStyle = '#F4ECDA';
    ctx.fillRect(mapX0, mapY0, mapW, mapH);

    // 4. Clip interior terrain details to playable map (except railways/roads extending subtly)
    ctx.save();
    ctx.beginPath();
    ctx.rect(mapX0 - outerPad * 0.4, mapY0 - outerPad * 0.4, mapW + outerPad * 0.8, mapH + outerPad * 0.8);
    ctx.clip();

    // 4a. Parks & Plazas from Districts
    for (const d of battle.districts ?? []) {
      if (!d.w || !d.h) continue;
      const dx = wx(d.x);
      const dy = wy(d.y);
      const dw = d.w * scale;
      const dh = d.h * scale;
      if (d.kind === 'park') {
        ctx.fillStyle = 'rgba(130, 162, 110, 0.30)';
        ctx.fillRect(dx, dy, dw, dh);
        drawHatchedRect(ctx, dx, dy, dw, dh, 'rgba(92, 128, 76, 0.25)', 12, 1);
      } else if (d.kind === 'plaza') {
        ctx.fillStyle = 'rgba(218, 206, 180, 0.55)';
        ctx.fillRect(dx, dy, dw, dh);
        ctx.strokeStyle = 'rgba(128, 108, 78, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(dx, dy, dw, dh);
      }
    }

    // 4b. Plateaus / High Ground Elevation Tiers (Contours + Hatched Cliff Edges!)
    const plateaus = battle.obstacles
      .filter((o) => o.kind === 'plateau' && !o.destroyed)
      .sort((a, b) => (a.elevationLevel ?? 1) - (b.elevationLevel ?? 1));
    for (const p of plateaus) {
      const lvl = p.elevationLevel ?? 1;
      const px = wx(p.x);
      const py = wy(p.y);
      const pw = p.w * scale;
      const ph = p.h * scale;
      ctx.fillStyle =
        lvl >= 2 ? 'rgba(182, 152, 106, 0.34)' : 'rgba(202, 178, 134, 0.24)';
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = lvl >= 2 ? '#7C5D32' : '#9B7D4C';
      ctx.lineWidth = Math.max(1.4, 2.2 * scale);
      ctx.strokeRect(px, py, pw, ph);
      // Cliff-edge hachure ticks
      ctx.strokeStyle = 'rgba(124, 93, 50, 0.52)';
      ctx.lineWidth = 1;
      const tickStep = Math.max(8, 26 * scale);
      for (let txp = px + 4; txp < px + pw - 4; txp += tickStep) {
        ctx.beginPath();
        ctx.moveTo(txp, py);
        ctx.lineTo(txp, py + 5);
        ctx.moveTo(txp, py + ph);
        ctx.lineTo(txp, py + ph - 5);
        ctx.stroke();
      }
    }

    // 4c. Authored Roads, Boulevards, Alleys, Tramlines & Railways
    for (const road of battle.roads ?? []) {
      if (road.points.length < 2) continue;
      ctx.save();
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'round';
      const rw = Math.max(2.5, road.width * scale);

      if (road.kind === 'rail_line') {
        // Railway gravel bed + cross ties + twin ink rails (matches Ref 1!)
        ctx.strokeStyle = 'rgba(130, 120, 104, 0.38)';
        ctx.lineWidth = rw;
        ctx.beginPath();
        road.points.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(wx(pt.x), wy(pt.y)) : ctx.lineTo(wx(pt.x), wy(pt.y))));
        ctx.stroke();

        ctx.strokeStyle = '#5B5146';
        ctx.lineWidth = Math.max(1, rw * 0.6);
        ctx.setLineDash([2.2, 4.5]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = '#403830';
        ctx.lineWidth = 1.25;
        ctx.stroke();
      } else {
        ctx.strokeStyle =
          road.kind === 'boulevard'
            ? '#DFD3BC'
            : road.kind === 'street'
              ? '#E4D9C4'
              : road.kind === 'alley'
                ? '#E7DEC9'
                : '#D9CBAE';
        ctx.lineWidth = rw;
        ctx.beginPath();
        road.points.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(wx(pt.x), wy(pt.y)) : ctx.lineTo(wx(pt.x), wy(pt.y))));
        ctx.stroke();

        // Subtle road curb outline
        ctx.strokeStyle = 'rgba(120, 102, 76, 0.45)';
        ctx.lineWidth = rw + 2;
        ctx.globalCompositeOperation = 'destination-over';
        ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';

        if (road.kind === 'tram_line' || (road.kind === 'boulevard' && battle.theme === 'eisengrad_capital')) {
          ctx.strokeStyle = 'rgba(72, 68, 66, 0.55)';
          ctx.lineWidth = 1.1;
          ctx.setLineDash([6, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      ctx.restore();
    }

    // 4d. Water, Rivers, Canals & Chasms
    for (const o of battle.obstacles) {
      if (o.destroyed) continue;
      if (o.kind !== 'water' && o.kind !== 'chasm') continue;
      const ox = wx(o.x);
      const oy = wy(o.y);
      const ow = o.w * scale;
      const oh = o.h * scale;
      if (o.kind === 'water') {
        ctx.fillStyle = 'rgba(126, 169, 192, 0.58)';
        ctx.fillRect(ox, oy, ow, oh);
        drawHatchedRect(ctx, ox, oy, ow, oh, 'rgba(66, 114, 142, 0.34)', 11, 1);
        ctx.strokeStyle = '#4B7B94';
        ctx.lineWidth = 1.3;
        ctx.strokeRect(ox, oy, ow, oh);
      } else {
        ctx.fillStyle = 'rgba(62, 54, 48, 0.58)';
        ctx.fillRect(ox, oy, ow, oh);
        drawHatchedRect(ctx, ox, oy, ow, oh, 'rgba(38, 30, 24, 0.5)', 8, 1.1);
        ctx.strokeStyle = '#3C322A';
        ctx.lineWidth = 1.5;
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
        ctx.fillStyle = '#E8DBC2';
        ctx.fillRect(ox, oy, ow, oh);
        ctx.strokeStyle = '#5E4B35';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(ox, oy, ow, oh);
      } else if (o.kind === 'ramp') {
        const ox = wx(o.x);
        const oy = wy(o.y);
        const ow = o.w * scale;
        const oh = o.h * scale;
        ctx.fillStyle = 'rgba(218, 194, 146, 0.72)';
        ctx.fillRect(ox, oy, ow, oh);
        ctx.strokeStyle = '#7E5E30';
        ctx.lineWidth = 1.3;
        ctx.strokeRect(ox, oy, ow, oh);
        // Draw ascending slope chevron inside ramp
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
        ctx.strokeStyle = '#5D4422';
        ctx.lineWidth = 1.6;
        const sz = Math.min(ow, oh) * 0.25;
        ctx.beginPath();
        ctx.moveTo(-sz, -sz * 0.7);
        ctx.lineTo(sz * 0.5, 0);
        ctx.lineTo(-sz, sz * 0.7);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4f. Grass, Trenches, Sandbags, Fences, Crates, Barrels
    for (const o of battle.obstacles) {
      if (o.kind === 'plateau' || o.kind === 'water' || o.kind === 'chasm' || o.kind === 'bridge' || o.kind === 'ramp') {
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
        // Live rubble marker when an obstacle was destroyed in combat!
        ctx.save();
        ctx.strokeStyle = 'rgba(115, 92, 68, 0.45)';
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
        ctx.fillStyle = 'rgba(116, 152, 92, 0.34)';
        ctx.fillRect(ox, oy, ow, oh);
        drawHatchedRect(ctx, ox, oy, ow, oh, 'rgba(84, 122, 66, 0.32)', 8, 1);
      } else if (o.kind === 'trench') {
        ctx.fillStyle = 'rgba(136, 114, 86, 0.44)';
        ctx.fillRect(ox, oy, ow, oh);
        ctx.strokeStyle = '#6E5538';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(ox, oy, ow, oh);
      } else if (o.kind === 'sandbag' || o.kind === 'fence' || o.kind === 'crate' || o.kind === 'barrel') {
        ctx.fillStyle = o.explosive ? '#C4533C' : '#A98A5C';
        ctx.fillRect(ox, oy, ow, oh);
        ctx.strokeStyle = '#53412B';
        ctx.lineWidth = 1;
        ctx.strokeRect(ox, oy, ow, oh);
      } else if (o.kind === 'rail') {
        ctx.fillStyle = 'rgba(115, 108, 100, 0.45)';
        ctx.fillRect(ox, oy, ow, oh);
        ctx.strokeStyle = '#4A433C';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(ox, oy, ow, oh);
      } else if (o.kind === 'wall') {
        ctx.fillStyle = '#8F8372';
        ctx.fillRect(ox, oy, ow, oh);
        ctx.strokeStyle = '#4A4034';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(ox, oy, ow, oh);
      } else if (o.kind === 'tower') {
        ctx.fillStyle = '#B89E72';
        ctx.fillRect(ox, oy, ow, oh);
        ctx.strokeStyle = '#4A3923';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(ox, oy, ow, oh);
        // Ladder icon on ladderSide
        if (o.ladderSide) {
          ctx.fillStyle = '#2B2219';
          const lx =
            o.ladderSide === 'west'
              ? ox - 4
              : o.ladderSide === 'east'
                ? ox + ow + 1
                : ox + ow * 0.5 - 2;
          const ly =
            o.ladderSide === 'north'
              ? oy - 4
              : o.ladderSide === 'south'
                ? oy + oh + 1
                : oy + oh * 0.5 - 2;
          ctx.fillRect(lx, ly, 4, 4);
        }
      } else if (o.kind === 'building') {
        if (o.enterable) {
          // Enterable building: warm cream interior cutout + double wall outline + doorway amber notch
          ctx.fillStyle = '#F7EFE0';
          ctx.fillRect(ox, oy, ow, oh);
          ctx.strokeStyle = '#6D5231';
          ctx.lineWidth = 2.2;
          ctx.strokeRect(ox, oy, ow, oh);
          ctx.strokeStyle = 'rgba(180, 134, 62, 0.65)';
          ctx.lineWidth = 1;
          ctx.strokeRect(ox + 3, oy + 3, Math.max(1, ow - 6), Math.max(1, oh - 6));
          // Doorway arrow marker
          const door = getBuildingDoorway(o);
          ctx.fillStyle = '#C9892C';
          ctx.beginPath();
          ctx.arc(wx(door.outsideX), wy(door.outsideY), Math.max(3, 5 * scale), 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Architectural solid city block with hand-drawn ink hatching (Refs 1 & 3)
          ctx.fillStyle = o.isLandmark ? '#BFA882' : '#CFC1A8';
          ctx.fillRect(ox, oy, ow, oh);
          drawHatchedRect(
            ctx,
            ox,
            oy,
            ow,
            oh,
            o.isLandmark ? 'rgba(92, 66, 36, 0.44)' : 'rgba(104, 88, 68, 0.30)',
            o.isLandmark ? 7 : 10,
            1,
          );
          ctx.strokeStyle = o.isLandmark ? '#4A3620' : '#655644';
          ctx.lineWidth = o.isLandmark ? 2.1 : 1.4;
          ctx.strokeRect(ox, oy, ow, oh);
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

    // 4h. Tactical Curved Ink Arrows (Ref 1 strategic flow arrows)
    for (const arrow of battle.tacticalArrows ?? []) {
      if (arrow.points.length < 2) continue;
      ctx.save();
      ctx.strokeStyle =
        arrow.color === 'imperial'
          ? 'rgba(148, 46, 46, 0.44)'
          : arrow.color === 'neutral'
            ? 'rgba(96, 86, 72, 0.42)'
            : 'rgba(62, 92, 122, 0.48)';
      ctx.fillStyle = ctx.strokeStyle;
      ctx.lineWidth = Math.max(3, 14 * scale);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (arrow.dashed) ctx.setLineDash([10, 8]);
      ctx.beginPath();
      arrow.points.forEach((pt, idx) =>
        idx === 0 ? ctx.moveTo(wx(pt.x), wy(pt.y)) : ctx.lineTo(wx(pt.x), wy(pt.y)),
      );
      ctx.stroke();
      ctx.setLineDash([]);
      // Arrowhead at final segment
      const pPrev = arrow.points[arrow.points.length - 2];
      const pEnd = arrow.points[arrow.points.length - 1];
      const ang = Math.atan2(pEnd.y - pPrev.y, pEnd.x - pPrev.x);
      const headLen = Math.max(10, 32 * scale);
      ctx.translate(wx(pEnd.x), wy(pEnd.y));
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(headLen * 0.55, 0);
      ctx.lineTo(-headLen * 0.55, -headLen * 0.48);
      ctx.lineTo(-headLen * 0.3, 0);
      ctx.lineTo(-headLen * 0.55, headLen * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore(); // end interior clip

    // 5. Signature Ochre Hatched Playable Boundary Perimeter (exact Valkyria Chronicles Ref 1/2/3 frame!)
    ctx.save();
    const borderW = 9;
    ctx.strokeStyle = 'rgba(186, 134, 42, 0.72)';
    ctx.lineWidth = borderW;
    ctx.strokeRect(mapX0, mapY0, mapW, mapH);
    ctx.strokeStyle = '#7A5418';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(mapX0, mapY0, mapW, mapH);
    ctx.restore();

    // 6. Coordinate Grid Lines & Margin Labels (01..N, A..H)
    ctx.save();
    const gridWorldStep = 250; // 250 px = 20 m
    ctx.strokeStyle = 'rgba(66, 56, 42, 0.22)';
    ctx.lineWidth = 0.85;
    ctx.fillStyle = 'rgba(62, 50, 36, 0.72)';
    ctx.font = '600 10px ui-monospace, SFMono-Regular, monospace';
    let colIdx = 1;
    for (let gx = 0; gx <= battle.width + 1; gx += gridWorldStep) {
      const sx = wx(Math.min(gx, battle.width));
      ctx.beginPath();
      ctx.moveTo(sx, mapY0 - 16);
      ctx.lineTo(sx, mapY0 + mapH + 16);
      ctx.stroke();
      if (gx < battle.width - 80) {
        ctx.fillText(String(colIdx).padStart(2, '0'), sx + 4, mapY0 - 6);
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
        ctx.fillText(rowChar, mapX0 - 15, sy + 12);
        rowIdx++;
      }
    }
    ctx.restore();

    // 7. Italic Serif District & Landmark Calligraphy Labels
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
      const ly = wy(worldCy);
      const fontSize = Math.max(11, Math.min(18, Math.round(13 * Math.sqrt(zoom))));
      ctx.font = `italic 700 ${fontSize}px Georgia, "Times New Roman", serif`;
      ctx.fillStyle = 'rgba(244, 236, 218, 0.78)';
      ctx.fillText(labelText, lx + 1, ly + 1);
      ctx.fillStyle =
        d.kind === 'high_place'
          ? '#6E4C1E'
          : d.kind === 'water'
            ? '#2F5C75'
            : '#3D3124';
      ctx.fillText(labelText, lx, ly);
    }
    ctx.restore();

    // 8. Secret Caches (undiscovered brass diamond)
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

    // 9. Base Camps & Objectives (Flag Squares matching Refs 1, 2, 3)
    for (const camp of battle.camps) {
      const cx = wx(camp.x);
      const cy = wy(camp.y);
      const rad = Math.max(12, camp.radius * scale);
      ctx.save();
      // Camp capture zone ring
      ctx.strokeStyle =
        camp.owner === 'ardenna'
          ? 'rgba(30, 82, 140, 0.55)'
          : 'rgba(155, 38, 38, 0.62)';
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

      // Flag badge square
      const sq = camp.isObjective ? 12 : 9.5;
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

      // Camp caption
      ctx.font = '700 10px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#2B2118';
      ctx.fillText(tx(camp.name), cx, cy + sq + 12);
      ctx.restore();
    }

    // 10. Interactive Route Preview Path + AP Cost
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

    // 11. Unit Badges (Ardenna Blue / Imperial Red Circular Class Badges + Facing Triangles!)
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

      // Facing directional pointer triangle outside circle (Refs 1, 2, 3!)
      ctx.save();
      ctx.translate(ux, uy);
      ctx.rotate(u.facing);
      ctx.fillStyle = isSelected ? '#F5D67A' : u.faction === 'ardenna' ? '#1B4B82' : '#942224';
      ctx.strokeStyle = '#FAF2DE';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(r + 7, 0);
      ctx.lineTo(r - 1, -5);
      ctx.lineTo(r - 1, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Drop shadow
      ctx.fillStyle = 'rgba(26, 20, 14, 0.35)';
      ctx.beginPath();
      ctx.arc(ux + 1.5, uy + 2, r, 0, Math.PI * 2);
      ctx.fill();

      // Main circular token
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

      // Compact HP strip underneath token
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
        ctx.fillStyle = 'rgba(246, 238, 222, 0.88)';
        ctx.fillText(shortName, ux + 1, uy - r - 6);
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
