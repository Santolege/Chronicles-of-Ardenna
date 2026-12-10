import type { NationId } from '../game/types';
import type { Locale } from '../game/i18n';
import { useI18n } from '../i18n/I18nContext';

interface FactionCrestProps {
  nation: NationId;
  size?: number;
  className?: string;
}

const CREST_ARIA: Record<Locale, Record<NationId, string>> = {
  ru: {
    ardenna: 'Герб Княжества Арденна',
    imperial: 'Герб Восточной Империи Кронос',
    federation: 'Герб Западной Торговой Федерации',
  },
  en: {
    ardenna: 'Coat of Arms of the Principality of Ardenna',
    imperial: 'Coat of Arms of the Eastern Empire of Kronos',
    federation: 'Coat of Arms of the Western Trade Federation',
  },
  uk: {
    ardenna: 'Герб Князівства Арденна',
    imperial: 'Герб Східної Імперії Кронос',
    federation: 'Герб Західної Торгової Федерації',
  },
};

/**
 * Ornate heraldic SVG coat of arms for the warring nations of Valdoria:
 * - Ardenna: Royal Azure shield, 8-petal Edelweiss star, gold crown, crossed silver sabers.
 * - Eastern Empire of Kronos: Obsidian-Crimson iron shield, double-headed steel eagle, brass industrial gear.
 * - Western Trade Federation: Deep Emerald maritime shield, golden scales of commerce over anchor.
 */
export function FactionCrest({ nation, size = 44, className = '' }: FactionCrestProps) {
  const { locale } = useI18n();
  const ariaLabel = CREST_ARIA[locale][nation];

  if (nation === 'ardenna') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={className}
        aria-label={ariaLabel}
      >
        {/* Crossed Silver Swords */}
        <line x1="10" y1="54" x2="54" y2="10" stroke="#CBD8E6" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="54" y1="54" x2="10" y2="10" stroke="#CBD8E6" strokeWidth="3.5" strokeLinecap="round" />
        {/* Royal Gold Crown */}
        <path
          d="M21 15 L23.5 6 L28.5 11.5 L32 4.5 L35.5 11.5 L40.5 6 L43 15 Z"
          fill="#E5C068"
          stroke="#2A1F10"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Heraldic Shield */}
        <path
          d="M15 16 H49 V35 C49 48 40 56 32 60 C24 56 15 48 15 35 Z"
          fill="#1B467C"
          stroke="#E5C068"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        {/* Inner Diagonal Sash */}
        <path d="M16.5 29 L47.5 29 L47.5 39 L16.5 39 Z" fill="#2A63A6" opacity="0.55" />
        {/* 8-Petal White Edelweiss */}
        <g transform="translate(32 36)">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <ellipse
              key={deg}
              cx="0"
              cy="-8.5"
              rx="2.6"
              ry="7.4"
              fill="#FAF5E6"
              transform={`rotate(${deg})`}
            />
          ))}
          <circle cx="0" cy="0" r="3.6" fill="#E8B84B" stroke="#183254" strokeWidth="0.9" />
        </g>
      </svg>
    );
  }

  if (nation === 'imperial') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={className}
        aria-label={ariaLabel}
      >
        {/* Brass Industrial Gear Halo */}
        <g transform="translate(32 32)">
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
            <rect
              key={deg}
              x="-2.5"
              y="-29"
              width="5"
              height="6"
              fill="#C79948"
              transform={`rotate(${deg})`}
            />
          ))}
        </g>
        {/* Iron-Trimmed Crimson Shield */}
        <path
          d="M14 13 H50 V34 C50 47 41 55.5 32 60 C23 55.5 14 47 14 34 Z"
          fill="#6E1619"
          stroke="#D4A650"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <path
          d="M17.5 16.5 H46.5 V33.5 C46.5 44 39.2 51.5 32 55.5 C24.8 51.5 17.5 44 17.5 33.5 Z"
          fill="#221D1F"
        />
        {/* Double-Headed Iron Eagle */}
        <path
          d="M32 28 L19 21 L22 30 L19.5 37 L26.5 39.5 L32 49 L37.5 39.5 L44.5 37 L42 30 L45 21 Z"
          fill="#DFD7C8"
          stroke="#181314"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        <circle cx="28" cy="23.5" r="3" fill="#DFD7C8" />
        <circle cx="36" cy="23.5" r="3" fill="#DFD7C8" />
        {/* Crimson Imperial Core Diamond */}
        <polygon points="32,27 36,34.5 32,42 28,34.5" fill="#C92A2A" stroke="#E2B964" strokeWidth="1" />
      </svg>
    );
  }

  // Western Trade Federation
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-label={ariaLabel}
    >
      <path
        d="M15 13 H49 V34 C49 47 40.5 55.5 32 60 C23.5 55.5 15 47 15 34 Z"
        fill="#164B3B"
        stroke="#E2BD6B"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* Maritime Anchor & Balance Scales */}
      <circle cx="32" cy="20" r="3.2" stroke="#E8C675" strokeWidth="2.2" />
      <line x1="32" y1="23.2" x2="32" y2="49" stroke="#E8C675" strokeWidth="2.8" strokeLinecap="round" />
      <line x1="20" y1="29" x2="44" y2="29" stroke="#E8C675" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M21 43 C24 50 40 50 43 43" stroke="#E8C675" strokeWidth="2.6" strokeLinecap="round" />
      {/* Scale Pans */}
      <path d="M17.5 35 H24.5 C24.5 38.2 22.8 39.8 21 39.8 C19.2 39.8 17.5 38.2 17.5 35 Z" fill="#F2D48A" />
      <path d="M39.5 35 H46.5 C46.5 38.2 44.8 39.8 43 39.8 C41.2 39.8 39.5 38.2 39.5 35 Z" fill="#F2D48A" />
    </svg>
  );
}
