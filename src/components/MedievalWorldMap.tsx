import { useState } from 'react';
import { Lock } from 'lucide-react';
import { MISSIONS } from '../game/data';
import type { CampaignState, NationId } from '../game/types';
import { useI18n } from '../i18n/I18nContext';
import { FactionCrest } from './FactionCrest';

interface MedievalWorldMapProps {
  campaign: CampaignState;
  selectedMissionIdx: number;
  onSelectMission: (idx: number) => void;
}

type MapRealmId = NationId | 'waldmark' | 'freecities';

interface RealmInfo {
  id: MapRealmId;
  name: string;
  capital: string;
  motto: string;
  summary: string;
  crestNation?: NationId;
}

const REALM_INFO: Record<MapRealmId, RealmInfo> = {
  ardenna: {
    id: 'ardenna',
    name: 'Княжество Арденна',
    capital: 'Брюль-Град',
    motto: '«Свет вершин не меркнет в буре»',
    summary:
      'Альпийская держава, хранительница чистых этеритовых жил. 7-й отряд ведёт контрнаступление через 12 оперативных секторов по суше, морю и небу.',
    crestNation: 'ardenna',
  },
  imperial: {
    id: 'imperial',
    name: 'Восточная Империя Кронос',
    capital: 'Айзенград',
    motto: '«Железо, Кровь и Единая Корона»',
    summary:
      'Милитаристская промышленная империя Востока. Её бронепоезда, дредноуты и орден Валькирий наступают тремя ударными клиньями.',
    crestNation: 'imperial',
  },
  federation: {
    id: 'federation',
    name: 'Атлантическая Федерация',
    capital: 'Порт-Атланта',
    motto: '«Море, Торговля и Равновесие»',
    summary:
      'Морская торговая республика Запада. Снабжает Арденну через Порт-Солей и удерживает морские пути Западного моря.',
    crestNation: 'federation',
  },
  waldmark: {
    id: 'waldmark',
    name: 'Северное Герцогство Вальдмарк',
    capital: 'Вальдбург',
    motto: '«Хвойный щит Севера»',
    summary:
      'Северное герцогство, контролирующее хвойные тракты, ледяные перевалы и северные рубежи на пути к Остхавену.',
  },
  freecities: {
    id: 'freecities',
    name: 'Вольные Южные Города',
    capital: 'Соль-Мар',
    motto: '«Золото весит больше стали»',
    summary:
      'Союз южных купеческих полисов. Через их бухты и древние руины пролегают обходные пути к Железному Бастиону.',
  },
};

const MISSION_MAP_NODES: {
  x: number;
  y: number;
  roman: string;
  urban?: boolean;
  naval?: boolean;
  airship?: boolean;
}[] = [
  { x: 382, y: 292, roman: 'I' }, // I: Мост у деревни Брюль
  { x: 432, y: 342, roman: 'II', urban: true }, // II: Кварталы Брюль-Града
  { x: 472, y: 248, roman: 'III' }, // III: Литейный узел Марк
  { x: 342, y: 396, roman: 'IV' }, // IV: Порт-Солей (прибрежная бухта)
  { x: 526, y: 314, roman: 'V' }, // V: Станция Верден
  { x: 558, y: 196, roman: 'VI' }, // VI: Ледяной перевал Шнеехорн
  { x: 632, y: 266, roman: 'VII', urban: true }, // VII: Проспекты Остхавена
  { x: 668, y: 368, roman: 'VIII' }, // VIII: Древние руины Этерита
  { x: 742, y: 284, roman: 'IX' }, // IX: Железный Бастион
  { x: 822, y: 336, roman: 'X', urban: true }, // X: Цитадель Айзенграда
  { x: 184, y: 386, roman: 'XI', naval: true }, // XI: Битва дредноутов Западного моря
  { x: 886, y: 162, roman: 'XII', airship: true }, // XII: Штурм небесного дирижабля «Зенит»
];

// Mercator progressive latitude parallels (wider spacing near northern pole, tighter south)
const MERCATOR_PARALLELS: { y: number; label: string }[] = [
  { y: 74, label: '65°N' },
  { y: 172, label: '55°N' },
  { y: 262, label: '45°N' },
  { y: 344, label: '35°N' },
  { y: 418, label: '25°N' },
  { y: 484, label: '15°N' },
];

// Evenly spaced vertical Mercator meridians
const MERCATOR_MERIDIANS: { x: number; label: string }[] = [
  { x: 112, label: '20°W' },
  { x: 236, label: '10°W' },
  { x: 360, label: '0°' },
  { x: 484, label: '10°E' },
  { x: 608, label: '20°E' },
  { x: 732, label: '30°E' },
  { x: 856, label: '40°E' },
];

function buildArrowSegmentPath(
  from: { x: number; y: number },
  to: { x: number; y: number },
  curveBend = -18,
): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  // Trim start/end so arrows stop cleanly outside wax seals
  const sx = from.x + ux * 15;
  const sy = from.y + uy * 15;
  const ex = to.x - ux * 18;
  const ey = to.y - uy * 18;
  const mx = (sx + ex) / 2 - uy * curveBend;
  const my = (sy + ey) / 2 + ux * curveBend;
  return `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
}

export function MedievalWorldMap({
  campaign,
  selectedMissionIdx,
  onSelectMission,
}: MedievalWorldMapProps) {
  const { t, tx } = useI18n();
  const [activeRealm, setActiveRealm] = useState<MapRealmId>('ardenna');
  const realm = REALM_INFO[activeRealm];

  const isSpecialSelected =
    selectedMissionIdx < 0 || selectedMissionIdx >= MISSION_MAP_NODES.length;
  const selectedNode = isSpecialSelected
    ? { x: 560, y: 245 }
    : (MISSION_MAP_NODES[selectedMissionIdx] ?? MISSION_MAP_NODES[0]);
  const prevNode = isSpecialSelected
    ? { x: 385, y: 268 }
    : selectedMissionIdx > 0
      ? (MISSION_MAP_NODES[selectedMissionIdx - 1] ?? { x: 268, y: 274 })
      : { x: 268, y: 274 };

  return (
    <div
      data-testid="medieval-world-map"
      className="relative w-full h-full flex flex-col bg-[#CFAF78] select-none overflow-hidden"
    >
      <div className="relative flex-1 min-h-0 flex items-center justify-center p-1 overflow-hidden">
        <div className="relative w-full max-h-full aspect-[1000/560]">
          <svg
            viewBox="0 0 1000 560"
            preserveAspectRatio="xMidYMid meet"
            className="w-full h-full block"
            role="img"
            aria-label={t('mapAriaLabel')}
          >
            <defs>
              {/* Aged Renaissance Atlas Vellum Base */}
              <radialGradient id="vellumBg" cx="50%" cy="48%" r="68%">
                <stop offset="0%" stopColor="#F5E7C4" />
                <stop offset="65%" stopColor="#E4CC9C" />
                <stop offset="100%" stopColor="#BC975D" />
              </radialGradient>
              {/* Engraved Mercator Ocean Wash */}
              <linearGradient id="seaWash" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#A2B8B8" stopOpacity="0.76" />
                <stop offset="50%" stopColor="#B8C7BE" stopOpacity="0.62" />
                <stop offset="100%" stopColor="#8CA4A6" stopOpacity="0.82" />
              </linearGradient>
              {/* Faction Territory Watercolor Washes */}
              <linearGradient id="fedFill" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#467A5E" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#2C5742" stopOpacity="0.34" />
              </linearGradient>
              <linearGradient id="ardFill" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#2E659B" stopOpacity="0.52" />
                <stop offset="100%" stopColor="#1E446D" stopOpacity="0.38" />
              </linearGradient>
              <linearGradient id="impFill" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#A12E28" stopOpacity="0.5" />
                <stop offset="100%" stopColor="#6B1B18" stopOpacity="0.36" />
              </linearGradient>
              <linearGradient id="waldFill" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#7A7853" stopOpacity="0.38" />
                <stop offset="100%" stopColor="#5C5A3D" stopOpacity="0.28" />
              </linearGradient>
              <linearGradient id="freeFill" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#B88A40" stopOpacity="0.42" />
                <stop offset="100%" stopColor="#8A6024" stopOpacity="0.3" />
              </linearGradient>

              {/* Engraved Copperplate Ocean Wave Stippling */}
              <pattern id="seaHatch" width="22" height="11" patternUnits="userSpaceOnUse">
                <path
                  d="M0 5.5 Q5.5 2.5 11 5.5 T22 5.5"
                  fill="none"
                  stroke="#4C6368"
                  strokeWidth="0.65"
                  strokeOpacity="0.34"
                />
              </pattern>

              {/* Tactical Attack Arrowhead Markers */}
              <marker
                id="arrowArdenna"
                viewBox="0 0 12 12"
                refX="9"
                refY="6"
                markerWidth="6.5"
                markerHeight="6.5"
                orient="auto"
              >
                <path d="M 0 1.2 L 10.5 6 L 0 10.8 L 2.4 6 Z" fill="#184C84" stroke="#F6E5B2" strokeWidth="0.7" />
              </marker>
              <marker
                id="arrowImperial"
                viewBox="0 0 12 12"
                refX="9"
                refY="6"
                markerWidth="6.8"
                markerHeight="6.8"
                orient="auto"
              >
                <path d="M 0 1 L 11 6 L 0 11 L 2.6 6 Z" fill="#9E1C1C" stroke="#F5DCB0" strokeWidth="0.7" />
              </marker>
              <marker
                id="arrowActiveGold"
                viewBox="0 0 14 14"
                refX="10"
                refY="7"
                markerWidth="7.5"
                markerHeight="7.5"
                orient="auto"
              >
                <path d="M 0 1 L 12.5 7 L 0 13 L 3 7 Z" fill="#F2C04B" stroke="#2B1808" strokeWidth="0.9" />
              </marker>

              <filter id="sealShadow" x="-30%" y="-30%" width="160%" height="160%">
                <feDropShadow dx="1" dy="2" stdDeviation="1.8" floodColor="#20140A" floodOpacity="0.6" />
              </filter>
            </defs>

            {/* 1. Base Parchment & Ocean Surface */}
            <rect x="0" y="0" width="1000" height="560" fill="url(#vellumBg)" />
            <rect x="26" y="26" width="948" height="508" fill="url(#seaWash)" />
            <rect x="26" y="26" width="948" height="508" fill="url(#seaHatch)" />

            {/* 2. MERCATOR GRATICULE (Straight Vertical Meridians & Progressively Spaced Parallels) */}
            <g stroke="#4E3A20" strokeOpacity="0.28" strokeWidth="0.8">
              {MERCATOR_MERIDIANS.map((m) => (
                <line key={m.label} x1={m.x} y1={26} x2={m.x} y2={534} />
              ))}
              {MERCATOR_PARALLELS.map((p) => (
                <line key={p.label} x1={26} y1={p.y} x2={974} y2={p.y} />
              ))}
            </g>
            {/* Golden Tropic / Strategic Latitude Line (45°N) */}
            <line
              x1="26"
              y1="262"
              x2="974"
              y2="262"
              stroke="#9C6F26"
              strokeWidth="1.15"
              strokeDasharray="8 5"
              strokeOpacity="0.45"
            />

            {/* Twin Mercator Portolan Loxodrome Rhumb Webs (West Sea & Southeast Sea) */}
            <g stroke="#5C4426" strokeOpacity="0.14" strokeWidth="0.7">
              {Array.from({ length: 16 }, (_, i) => {
                const ang = (i / 16) * Math.PI * 2;
                return (
                  <g key={i}>
                    <line
                      x1={108}
                      y1={444}
                      x2={108 + Math.cos(ang) * 1050}
                      y2={444 + Math.sin(ang) * 1050}
                    />
                    <line
                      x1={892}
                      y1={462}
                      x2={892 + Math.cos(ang) * 760}
                      y2={462 + Math.sin(ang) * 760}
                    />
                  </g>
                );
              })}
            </g>

            {/* 3. CONTINENTAL LANDMASSES & PAINTED POLITICAL TERRITORIES */}
            {/* Northern Duchy of Waldmark */}
            <path
              d="M 272 56 L 456 48 L 624 60 L 660 124 L 542 152 L 420 144 L 310 158 L 254 116 Z"
              fill="url(#waldFill)"
              stroke="#4B3821"
              strokeWidth="2.2"
              strokeLinejoin="round"
              className="cursor-pointer transition-opacity hover:opacity-90"
              onMouseEnter={() => setActiveRealm('waldmark')}
              onClick={() => setActiveRealm('waldmark')}
            />

            {/* Atlantic Federation (West) */}
            <path
              d="M 80 146 L 188 104 L 310 158 L 352 246 L 326 352 L 246 404 L 154 378 L 96 312 L 68 228 Z"
              fill="url(#fedFill)"
              stroke="#244434"
              strokeWidth="2.5"
              strokeLinejoin="round"
              className="cursor-pointer transition-opacity hover:opacity-90"
              onMouseEnter={() => setActiveRealm('federation')}
              onClick={() => setActiveRealm('federation')}
            />

            {/* Principality of Ardenna (Central Alpine Heartland) */}
            <path
              d="M 310 158 L 420 144 L 542 152 L 598 208 L 578 318 L 520 378 L 382 372 L 326 352 L 352 246 Z"
              fill="url(#ardFill)"
              stroke="#17385D"
              strokeWidth="2.8"
              strokeLinejoin="round"
              className="cursor-pointer transition-opacity hover:opacity-95"
              onMouseEnter={() => setActiveRealm('ardenna')}
              onClick={() => setActiveRealm('ardenna')}
            />

            {/* Eastern Empire of Kronos */}
            <path
              d="M 542 152 L 660 124 L 784 86 L 916 110 L 948 228 L 928 368 L 832 454 L 692 434 L 592 386 L 578 318 L 598 208 Z"
              fill="url(#impFill)"
              stroke="#6E1E1B"
              strokeWidth="2.8"
              strokeLinejoin="round"
              className="cursor-pointer transition-opacity hover:opacity-90"
              onMouseEnter={() => setActiveRealm('imperial')}
              onClick={() => setActiveRealm('imperial')}
            />

            {/* Southern Free Cities */}
            <path
              d="M 326 352 L 382 372 L 520 378 L 592 386 L 666 446 L 606 502 L 444 508 L 316 468 L 268 416 Z"
              fill="url(#freeFill)"
              stroke="#69481E"
              strokeWidth="2.2"
              strokeLinejoin="round"
              className="cursor-pointer transition-opacity hover:opacity-90"
              onMouseEnter={() => setActiveRealm('freecities')}
              onClick={() => setActiveRealm('freecities')}
            />

            {/* Coastline Rippling Double-Outline Halo (Mercator Copperplate Engraving Style) */}
            <g fill="none" stroke="#3E5860" strokeWidth="1" strokeOpacity="0.42" strokeDasharray="3 3">
              <path d="M 74 142 L 188 96 L 250 112 L 268 50 L 458 42 L 628 54 L 786 80 L 924 106 L 955 228 L 934 374 L 836 462 L 672 448 L 610 510 L 440 515 L 310 474 L 244 412 L 150 384 L 90 314 L 62 228 Z" />
            </g>

            {/* Inked Dashed Geopolitical Frontiers */}
            <g fill="none" stroke="#362413" strokeWidth="1.6" strokeDasharray="7 5" strokeOpacity="0.72">
              <path d="M 310 158 L 352 246 L 326 352" />
              <path d="M 542 152 L 598 208 L 578 318 L 592 386" />
              <path d="M 382 372 L 520 378 L 592 386" />
              <path d="M 310 158 L 420 144 L 542 152 L 660 124" />
            </g>

            {/* 4. ENGRAVED RIVERS, MOUNTAIN CHAINS & MARITIME VIGNETTES */}
            <g fill="none" stroke="#335C78" strokeWidth="2.1" strokeLinecap="round" strokeOpacity="0.7">
              <path d="M 424 148 Q 416 218 446 278 Q 466 328 428 386 Q 402 442 362 496" />
              <path d="M 744 134 Q 716 212 686 274 Q 664 338 712 432" />
              <path d="M 278 164 Q 248 232 212 292 Q 168 338 118 352" />
            </g>

            {/* Engraved Mountain Peaks */}
            <g fill="#D9C298" stroke="#4D3A24" strokeWidth="1.4" strokeLinejoin="round">
              {[
                [392, 174, 15],
                [414, 168, 19],
                [440, 176, 16],
                [472, 166, 19],
                [500, 174, 14],
                [616, 166, 20],
                [644, 156, 23],
                [674, 166, 18],
                [700, 154, 21],
                [724, 168, 17],
              ].map(([mx, my, sz], idx) => (
                <g key={idx}>
                  <polygon points={`${mx - sz},${my + sz * 0.62} ${mx},${my - sz * 0.62} ${mx + sz},${my + sz * 0.62}`} />
                  <path
                    d={`M ${mx} ${my - sz * 0.62} L ${mx + sz * 0.25} ${my + sz * 0.62}`}
                    stroke="#4D3A24"
                    strokeOpacity="0.45"
                    strokeWidth="0.9"
                  />
                </g>
              ))}
            </g>

            {/* Renaissance Galleon Vignette (Western Ocean) */}
            <g transform="translate(86, 102)" opacity="0.72" stroke="#36281A" fill="none">
              <path d="M -20 12 Q 0 21 22 12 L 16 19 L -14 19 Z" fill="#6D5033" strokeWidth="1.3" />
              <line x1="0" y1="12" x2="0" y2="-15" strokeWidth="1.5" />
              <path d="M 0 -12 Q 15 -4 11 7 L 0 7 Z" fill="#F4E7C5" strokeWidth="1.1" />
              <path d="M 0 -9 Q -11 -2 -8 6 L 0 6 Z" fill="#E8D6AF" strokeWidth="1" />
              <path d="M -26 22 Q -13 18 0 22 T 26 22" stroke="#3E5860" strokeWidth="1" />
            </g>

            {/* Renaissance Sea-Serpent Vignette (Southern Bay) */}
            <g transform="translate(216, 488)" opacity="0.6" stroke="#354B4E" fill="none" strokeWidth="1.4">
              <path d="M -30 4 Q -20 -8 -10 4 T 10 4 T 30 0" />
              <circle cx="32" cy="-2" r="2.8" fill="#465F63" />
              <path d="M -34 8 Q -18 5 0 8 T 36 8" strokeOpacity="0.55" strokeWidth="0.9" />
            </g>

            {/* Primary Ornate 16-Point Mercator Compass Rose (Bottom-Left Sea) */}
            <g transform="translate(108, 444)">
              <circle cx="0" cy="0" r="44" fill="#EEDBB0" fillOpacity="0.9" stroke="#4A341B" strokeWidth="2" />
              <circle cx="0" cy="0" r="37" fill="none" stroke="#8C652C" strokeWidth="1" strokeDasharray="3 2.5" />
              <polygon points="0,-40 7,-7 40,0 7,7 0,40 -7,7 -40,0 -7,-7" fill="#BC8A39" stroke="#362413" strokeWidth="1.1" />
              <polygon points="0,-40 0,0 7,-7" fill="#3E2812" />
              <polygon points="40,0 0,0 7,7" fill="#3E2812" />
              <polygon points="0,40 0,0 -7,7" fill="#3E2812" />
              <polygon points="-40,0 0,0 -7,-7" fill="#3E2812" />
              <polygon points="-24,-24 -4,-4 24,-24 4,-4 24,24 4,4 -24,24 -4,4" fill="#D9B160" stroke="#362413" strokeWidth="0.8" />
              <circle cx="0" cy="0" r="4.5" fill="#F7EACA" stroke="#362413" strokeWidth="1.3" />
              <text x="0" y="-47" textAnchor="middle" fill="#2A1D10" fontFamily="Cormorant Garamond, Georgia, serif" fontWeight="700" fontSize="13">{t('mapCompassN')}</text>
              <text x="0" y="55" textAnchor="middle" fill="#2A1D10" fontFamily="Cormorant Garamond, Georgia, serif" fontWeight="700" fontSize="12">{t('mapCompassS')}</text>
              <text x="-50" y="4" textAnchor="middle" fill="#2A1D10" fontFamily="Cormorant Garamond, Georgia, serif" fontWeight="700" fontSize="12">{t('mapCompassW')}</text>
              <text x="50" y="4" textAnchor="middle" fill="#2A1D10" fontFamily="Cormorant Garamond, Georgia, serif" fontWeight="700" fontSize="12">{t('mapCompassE')}</text>
            </g>

            {/* Secondary Mini Compass Rose (Southeast Bay) */}
            <g transform="translate(892, 462) scale(0.55)" opacity="0.82">
              <circle cx="0" cy="0" r="38" fill="#EEDBB0" fillOpacity="0.82" stroke="#4A341B" strokeWidth="2" />
              <polygon points="0,-35 6,-6 35,0 6,6 0,35 -6,6 -35,0 -6,-6" fill="#BC8A39" stroke="#362413" strokeWidth="1.2" />
              <circle cx="0" cy="0" r="4" fill="#3E2812" />
            </g>

            {/* 5. COUNTRY NAMES, CAPITALS & OCEANS */}
            <text
              x="128"
              y="372"
              textAnchor="middle"
              fill="#354C52"
              fontFamily="Cormorant Garamond, Georgia, serif"
              fontStyle="italic"
              fontWeight="600"
              fontSize="14.5"
              letterSpacing="3"
            >
              {t('mapWestSea')}
            </text>

            {/* Atlantic Federation */}
            <g className="pointer-events-none">
              <text x="206" y="236" textAnchor="middle" fill="#183A2B" fontFamily="Cormorant Garamond, Georgia, serif" fontWeight="700" fontSize="18.5" letterSpacing="1">
                {t('mapRealmFedLine1')}
              </text>
              <text x="206" y="256" textAnchor="middle" fill="#183A2B" fontFamily="Cormorant Garamond, Georgia, serif" fontWeight="700" fontSize="17.5" letterSpacing="1">
                {t('mapRealmFedLine2')}
              </text>
              <circle cx="146" cy="298" r="5" fill="#F4DF9B" stroke="#1A3829" strokeWidth="1.6" />
              <circle cx="146" cy="298" r="2" fill="#1A3829" />
              <text x="157" y="303" fill="#183024" fontFamily="Cormorant Garamond, Georgia, serif" fontWeight="700" fontSize="13.5">
                ★ {tx('Порт-Атланта')}
              </text>
            </g>

            {/* Principality of Ardenna */}
            <g className="pointer-events-none">
              <text x="444" y="196" textAnchor="middle" fill="#122E4D" fontFamily="Cormorant Garamond, Georgia, serif" fontWeight="700" fontSize="13.8" letterSpacing="0.55">
                {t('mapRealmArdenna')}
              </text>
              <circle cx="384" cy="350" r="4.8" fill="#F7DF8E" stroke="#133152" strokeWidth="1.8" />
              <text x="394" y="354" fill="#0F2742" fontFamily="Cormorant Garamond, Georgia, serif" fontWeight="700" fontSize="13">
                ★ {tx('Брюль-Град')}
              </text>
            </g>

            {/* Eastern Empire of Kronos */}
            <g className="pointer-events-none">
              <text x="822" y="196" textAnchor="middle" fill="#4F1211" fontFamily="Cormorant Garamond, Georgia, serif" fontWeight="700" fontSize="18" letterSpacing="1.2">
                {t('mapRealmImpLine1')}
              </text>
              <text x="822" y="218" textAnchor="middle" fill="#4F1211" fontFamily="Cormorant Garamond, Georgia, serif" fontWeight="700" fontSize="21" letterSpacing="2">
                {t('mapRealmImpLine2')}
              </text>
              <circle cx="848" cy="364" r="5.5" fill="#F4D37C" stroke="#5A1311" strokeWidth="1.8" />
              <text x="858" y="368" fill="#45100F" fontFamily="Cormorant Garamond, Georgia, serif" fontWeight="700" fontSize="13.5">
                ★ {tx('Айзенград')}
              </text>
            </g>

            {/* Northern Duchy of Waldmark */}
            <g className="pointer-events-none">
              <text x="462" y="92" textAnchor="middle" fill="#3F3B26" fontFamily="Cormorant Garamond, Georgia, serif" fontWeight="700" fontSize="14.5" letterSpacing="1.2">
                {t('mapRealmWaldmark')}
              </text>
              <circle cx="424" cy="112" r="3.8" fill="#F2E2B4" stroke="#3F3B26" strokeWidth="1.4" />
              <text x="434" y="116" fill="#3F3B26" fontFamily="Cormorant Garamond, Georgia, serif" fontWeight="700" fontSize="12">
                ★ {tx('Вальдбург')}
              </text>
            </g>

            {/* Southern Free Cities */}
            <g className="pointer-events-none">
              <text x="478" y="446" textAnchor="middle" fill="#4E3514" fontFamily="Cormorant Garamond, Georgia, serif" fontWeight="700" fontSize="14.5" letterSpacing="1.1">
                {t('mapRealmFreeCities')}
              </text>
              <circle cx="442" cy="468" r="3.8" fill="#F5DF9B" stroke="#4E3514" strokeWidth="1.4" />
              <text x="452" y="472" fill="#4E3514" fontFamily="Cormorant Garamond, Georgia, serif" fontWeight="700" fontSize="12">
                ★ {tx('Соль-Мар')}
              </text>
            </g>

            {/* 6. TACTICAL OFFENSIVE ATTACK ARROWS (Imperial Invasion Wedges + 7th Squad 10-Chapter Offensive) */}
            <g data-testid="mercator-attack-arrows">
              {/* Imperial Kronos Crimson Invasion Wedges (pushing West from Eisengrad & Northern Ridge) */}
              <g fill="none" strokeLinecap="round">
                <path
                  d="M 790 156 Q 684 148 584 188"
                  stroke="#9E1C1C"
                  strokeWidth="3.6"
                  strokeOpacity="0.78"
                  markerEnd="url(#arrowImperial)"
                />
                <path
                  d="M 886 248 Q 798 242 758 274"
                  stroke="#9E1C1C"
                  strokeWidth="4.2"
                  strokeOpacity="0.82"
                  markerEnd="url(#arrowImperial)"
                />
                <path
                  d="M 776 392 Q 726 398 688 378"
                  stroke="#9E1C1C"
                  strokeWidth="3.2"
                  strokeOpacity="0.74"
                  markerEnd="url(#arrowImperial)"
                />
                <path
                  d="M 604 336 Q 536 374 456 350"
                  stroke="#9E1C1C"
                  strokeWidth="3.2"
                  strokeDasharray="6 4"
                  strokeOpacity="0.72"
                  markerEnd="url(#arrowImperial)"
                />
              </g>

              {/* Ardenna 7th Squad Cobalt Counter-Offensive Tactical Arrows across all 10 Chapters (I -> X) */}
              {MISSION_MAP_NODES.slice(0, -1).map((fromNode, idx) => {
                const toNode = MISSION_MAP_NODES[idx + 1];
                const bend = idx % 2 === 0 ? -16 : 16;
                const d = buildArrowSegmentPath(fromNode, toNode, bend);
                const isCompletedLeg = idx < campaign.highestUnlockedMission;
                return (
                  <g key={`arrow-leg-${idx}`}>
                    <path
                      d={d}
                      fill="none"
                      stroke="#F7E8BF"
                      strokeWidth={isCompletedLeg ? 5.6 : 4.2}
                      strokeOpacity="0.7"
                      strokeLinecap="round"
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke="#184C84"
                      strokeWidth={isCompletedLeg ? 3.4 : 2.3}
                      strokeDasharray={isCompletedLeg ? undefined : '5 4'}
                      strokeOpacity={isCompletedLeg ? 0.94 : 0.65}
                      strokeLinecap="round"
                      markerEnd="url(#arrowArdenna)"
                    />
                  </g>
                );
              })}

              {/* Highlighted Golden Active Attack Vector pointing directly into the Selected Chapter */}
              <g>
                <path
                  d={buildArrowSegmentPath(prevNode, selectedNode, selectedMissionIdx % 2 === 0 ? -18 : 18)}
                  fill="none"
                  stroke="#2B1808"
                  strokeWidth="7.4"
                  strokeLinecap="round"
                  strokeOpacity="0.75"
                />
                <path
                  d={buildArrowSegmentPath(prevNode, selectedNode, selectedMissionIdx % 2 === 0 ? -18 : 18)}
                  fill="none"
                  stroke="#F2C04B"
                  strokeWidth="4.4"
                  strokeLinecap="round"
                  markerEnd="url(#arrowActiveGold)"
                />
              </g>
            </g>

            {/* 7. CLICKABLE WAX-SEAL MISSION MARKERS (ALL 10 CHAPTERS I–X) */}
            {MISSIONS.map((m, idx) => {
              const pt = MISSION_MAP_NODES[idx] ?? MISSION_MAP_NODES[0];
              const unlocked = idx <= campaign.highestUnlockedMission;
              const selected = idx === selectedMissionIdx;
              const rank = campaign.bestRanks[idx];
              return (
                <g
                  key={m.id}
                  transform={`translate(${pt.x}, ${pt.y})`}
                  onClick={() => onSelectMission(idx)}
                  className="cursor-pointer"
                  filter="url(#sealShadow)"
                >
                  {selected && (
                    <circle
                      cx="0"
                      cy="0"
                      r="20"
                      fill="none"
                      stroke="#F8E29D"
                      strokeWidth="2.4"
                      strokeDasharray="4 3"
                    />
                  )}
                  <circle
                    cx="0"
                    cy="0"
                    r={selected ? 15.5 : 13}
                    fill={
                      selected
                        ? '#184A7E'
                        : unlocked
                          ? pt.naval
                            ? '#185A7C'
                            : pt.airship
                              ? '#82561B'
                              : '#922220'
                          : '#5E5549'
                    }
                    stroke={pt.naval ? '#8CE0FF' : pt.airship ? '#FFE28A' : pt.urban ? '#F7D87A' : '#EED189'}
                    strokeWidth={selected ? 2.5 : 1.8}
                  />
                  {pt.naval && (
                    <g transform="translate(0, -21)" opacity="0.92">
                      <path d="M -12 2 L 12 2 L 8 6 L -8 6 Z" fill="#184C72" stroke="#F4E6C3" strokeWidth="0.9" />
                      <rect x="-4" y="-3" width="8" height="5" fill="#184C72" stroke="#F4E6C3" strokeWidth="0.7" />
                    </g>
                  )}
                  {pt.airship && (
                    <g transform="translate(0, -22)" opacity="0.94">
                      <ellipse cx="0" cy="0" rx="13" ry="5.5" fill="#7D5218" stroke="#F9E7B8" strokeWidth="1" />
                      <rect x="-5" y="5" width="10" height="3" fill="#2A1E12" />
                    </g>
                  )}
                  <text
                    x="0"
                    y="4.5"
                    textAnchor="middle"
                    fill="#FAF2DF"
                    fontFamily="Cormorant Garamond, Georgia, serif"
                    fontWeight="700"
                    fontSize={pt.roman.length > 2 ? '10.5' : '12.5'}
                  >
                    {pt.roman}
                  </text>
                  {rank && (
                    <g transform="translate(11, -11)">
                      <circle cx="0" cy="0" r="7" fill="#D9A43A" stroke="#24180B" strokeWidth="1.1" />
                      <text
                        x="0"
                        y="3.2"
                        textAnchor="middle"
                        fill="#1D140A"
                        fontFamily="Manrope, sans-serif"
                        fontWeight="800"
                        fontSize="8.5"
                      >
                        {rank}
                      </text>
                    </g>
                  )}
                  {selected && (
                    <g transform="translate(0, 19)">
                      <rect
                        x="-58"
                        y="0"
                        width="116"
                        height="17"
                        rx="2"
                        fill="#19130E"
                        fillOpacity="0.94"
                        stroke="#DFB55B"
                        strokeWidth="1"
                      />
                      <text
                        x="0"
                        y="11.5"
                        textAnchor="middle"
                        fill="#FAF1DA"
                        fontFamily="Manrope, sans-serif"
                        fontWeight="700"
                        fontSize="9"
                      >
                        {(() => {
                          const mt = tx(m.title);
                          return mt.length > 18 ? `${mt.slice(0, 17)}…` : mt;
                        })()}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* 8. AUTHENTIC MERCATOR GRADUATED DEGREE BORDER (Alternating Black/Ivory Segments) */}
            {/* Top & Bottom degree bars */}
            {Array.from({ length: 24 }, (_, i) => {
              const segW = 948 / 24;
              const x = 26 + i * segW;
              const dark = i % 2 === 0;
              return (
                <g key={`hdeg-${i}`}>
                  <rect x={x} y={14} width={segW} height={12} fill={dark ? '#2D2114' : '#F4E6C3'} stroke="#3B2915" strokeWidth="0.7" />
                  <rect x={x} y={534} width={segW} height={12} fill={dark ? '#2D2114' : '#F4E6C3'} stroke="#3B2915" strokeWidth="0.7" />
                </g>
              );
            })}
            {/* Left & Right degree bars */}
            {Array.from({ length: 14 }, (_, i) => {
              const segH = 508 / 14;
              const y = 26 + i * segH;
              const dark = i % 2 === 0;
              return (
                <g key={`vdeg-${i}`}>
                  <rect x={14} y={y} width={12} height={segH} fill={dark ? '#2D2114' : '#F4E6C3'} stroke="#3B2915" strokeWidth="0.7" />
                  <rect x={974} y={y} width={12} height={segH} fill={dark ? '#2D2114' : '#F4E6C3'} stroke="#3B2915" strokeWidth="0.7" />
                </g>
              );
            })}

            {/* Outer & Inner Double Engraving Borders + Gold Corner Medallions */}
            <rect x="6" y="6" width="988" height="548" fill="none" stroke="#3B2915" strokeWidth="3.2" />
            <rect x="14" y="14" width="972" height="532" fill="none" stroke="#6E4E24" strokeWidth="1.2" />
            <rect x="26" y="26" width="948" height="508" fill="none" stroke="#3B2915" strokeWidth="1.6" />

            {[
              [14, 14],
              [974, 14],
              [14, 534],
              [974, 534],
            ].map(([cx, cy], idx) => (
              <rect
                key={`corner-${idx}`}
                x={cx}
                y={cy}
                width="12"
                height="12"
                fill="#C49540"
                stroke="#2D2114"
                strokeWidth="1.2"
              />
            ))}

            {/* Mercator Coordinate Labels along Margins */}
            <g fill="#2C1F12" fontFamily="Cormorant Garamond, Georgia, serif" fontWeight="700" fontSize="9.5">
              {MERCATOR_MERIDIANS.map((m) => (
                <text key={`ml-${m.label}`} x={m.x} y={12} textAnchor="middle">
                  {m.label}
                </text>
              ))}
              {MERCATOR_PARALLELS.map((p) => (
                <text key={`pl-${p.label}`} x={30} y={p.y - 3} fill="#3F2E1A" fontSize="9">
                  {p.label}
                </text>
              ))}
            </g>

            {/* 9. RENAISSANCE MERCATOR STRAPWORK TITLE CARTOUCHE (Top-Left) */}
            <g transform="translate(36, 34)">
              <path
                d="M 8 0 L 238 0 Q 248 0 248 10 L 248 44 Q 248 54 238 54 L 8 54 Q -2 54 -2 44 L -2 10 Q -2 0 8 0 Z"
                fill="#F5E8C6"
                fillOpacity="0.96"
                stroke="#4A3217"
                strokeWidth="2"
              />
              <rect x="5" y="5" width="236" height="44" fill="none" stroke="#B0843B" strokeWidth="1.1" />
              {/* Ornamental gold corner studs */}
              <circle cx="5" cy="5" r="2.2" fill="#B0843B" />
              <circle cx="241" cy="5" r="2.2" fill="#B0843B" />
              <circle cx="5" cy="49" r="2.2" fill="#B0843B" />
              <circle cx="241" cy="49" r="2.2" fill="#B0843B" />
              <text
                x="123"
                y="22"
                textAnchor="middle"
                fill="#26190C"
                fontFamily="Cormorant Garamond, Georgia, serif"
                fontWeight="700"
                fontSize="14.5"
                letterSpacing="1.2"
              >
                NOVA TABULA VALDORIAE
              </text>
              <text
                x="123"
                y="36"
                textAnchor="middle"
                fill="#6B4B22"
                fontFamily="Cormorant Garamond, Georgia, serif"
                fontStyle="italic"
                fontWeight="600"
                fontSize="10.5"
              >
                {t('mapSubtitleCartouche')}
              </text>
              {/* Engraved Mercator Scale Bar */}
              <g transform="translate(52, 41)">
                <rect x="0" y="0" width="35" height="4" fill="#2D2114" />
                <rect x="35" y="0" width="35" height="4" fill="#F5E8C6" stroke="#2D2114" strokeWidth="0.7" />
                <rect x="70" y="0" width="35" height="4" fill="#2D2114" />
                <rect x="105" y="0" width="35" height="4" fill="#F5E8C6" stroke="#2D2114" strokeWidth="0.7" />
              </g>
            </g>

            {/* 10. TACTICAL LEGEND BOX (Bottom-Right Engraved Cartouche) */}
            <g transform="translate(646, 466)">
              <rect
                x="0"
                y="0"
                width="212"
                height="60"
                fill="#F4E7C4"
                fillOpacity="0.94"
                stroke="#4A3217"
                strokeWidth="1.6"
              />
              <rect x="3" y="3" width="206" height="54" fill="none" stroke="#B0843B" strokeWidth="0.8" />
              <line x1="12" y1="17" x2="42" y2="17" stroke="#184C84" strokeWidth="3" markerEnd="url(#arrowArdenna)" />
              <text x="52" y="20" fill="#1E160D" fontFamily="Manrope, sans-serif" fontWeight="700" fontSize="9.5">
                {t('mapLegendSquad7')}
              </text>
              <line x1="12" y1="33" x2="42" y2="33" stroke="#9E1C1C" strokeWidth="3" markerEnd="url(#arrowImperial)" />
              <text x="52" y="36" fill="#1E160D" fontFamily="Manrope, sans-serif" fontWeight="700" fontSize="9.5">
                {t('mapLegendImperial')}
              </text>
              <line x1="12" y1="48" x2="42" y2="48" stroke="#F2C04B" strokeWidth="3.5" markerEnd="url(#arrowActiveGold)" />
              <text x="52" y="51" fill="#1E160D" fontFamily="Manrope, sans-serif" fontWeight="700" fontSize="9.5">
                {t('mapLegendActive')}
              </text>
            </g>
          </svg>

          {/* Crisp Vector Coats of Arms Overlaid Directly on the 3 Great Powers */}
          <button
            type="button"
            onClick={() => setActiveRealm('federation')}
            title={`${tx('Атлантическая Федерация')} · ${t('mapCapitalLabel')} ${tx('Порт-Атланта')}`}
            className="absolute left-[20.5%] top-[32%] -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-transform hover:scale-110"
          >
            <FactionCrest nation="federation" size={34} />
          </button>
          <button
            type="button"
            onClick={() => setActiveRealm('ardenna')}
            title={`${tx('Княжество Арденна')} · ${t('mapCapitalLabel')} ${tx('Брюль-Град')}`}
            className="absolute left-[36.5%] top-[41%] -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-transform hover:scale-110"
          >
            <FactionCrest nation="ardenna" size={34} />
          </button>
          <button
            type="button"
            onClick={() => setActiveRealm('imperial')}
            title={`${tx('Восточная Империя Кронос')} · ${t('mapCapitalLabel')} ${tx('Айзенград')}`}
            className="absolute left-[84%] top-[26%] -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-transform hover:scale-110"
          >
            <FactionCrest nation="imperial" size={38} />
          </button>

          {/* Lock indicator badge on locked missions */}
          {MISSIONS.map((m, idx) => {
            const unlocked = idx <= campaign.highestUnlockedMission;
            if (unlocked) return null;
            const pt = MISSION_MAP_NODES[idx] ?? MISSION_MAP_NODES[0];
            return (
              <div
                key={m.id}
                style={{ left: `${(pt.x / 1000) * 100}%`, top: `${((pt.y - 16) / 560) * 100}%` }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 bg-[#231D17] border border-[#C7A05A]/70 p-0.5 text-[#E8D5A8]"
              >
                <Lock className="w-2.5 h-2.5" />
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Geopolitical Realm Ledger Bar */}
      <div className="shrink-0 bg-[#231A12] border-t-2 border-[#7E5D2D] px-3.5 py-2 flex items-center gap-3 text-[#F3E8D0]">
        {realm.crestNation ? (
          <FactionCrest nation={realm.crestNation} size={30} className="shrink-0" />
        ) : (
          <div className="w-8 h-8 shrink-0 border border-[#C69C4F]/60 bg-[#3B2E20] flex items-center justify-center font-display font-bold text-sm text-[#E8C87A]">
            ✦
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <span className="font-display text-base font-bold text-[#F6DD9C]">{tx(realm.name)}</span>
            <span className="text-[11px] font-mono-tabular text-[#D7C6A3]">
              {t('mapCapitalLabel')} <strong className="text-[#FAF2DF]">{tx(realm.capital)}</strong>
            </span>
            <span className="text-[11px] italic text-[#CBB58D] hidden sm:inline">{tx(realm.motto)}</span>
          </div>
          <p className="text-[11px] text-[#DED2BA] leading-snug truncate">{tx(realm.summary)}</p>
        </div>
      </div>
    </div>
  );
}
