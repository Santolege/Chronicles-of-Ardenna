import { useEffect, useState } from 'react';
import { BookOpen, ChevronRight, FastForward, Layers } from 'lucide-react';
import type { StoryChoice, StoryScene } from '../game/types';
import type { Locale } from '../game/i18n';
import {
  getSceneHeaderBackdrop,
  resolveMangaPanelArt,
  type MangaMoodGraphic,
  type MissionTheme,
} from '../game/mangaArt';
import { useI18n } from '../i18n/I18nContext';
import { LanguageSwitcher } from './LanguageSwitcher';

interface MangaBriefingProps {
  scene: StoryScene;
  missionTheme?: MissionTheme;
  tacticalMapImage?: string;
  onApplyChoice: (choice: StoryChoice) => void;
  onComplete: () => void;
}

const MANGA_COPY: Record<
  Locale,
  {
    pageCounter: (p: number, tp: number, c: number, tc: number) => string;
    revealPageBtn: string;
    ribbonHint: string;
    panelTag: (n: number) => string;
    clickNextPanel: string;
    choiceHeader: string;
    pageTab: (n: number) => string;
    nextPageBtn: string;
  }
> = {
  ru: {
    pageCounter: (p, tp, c, tc) => `Стр. ${p}/${tp} · Кадр ${c}/${tc}`,
    revealPageBtn: 'Вся страница',
    ribbonHint: 'Каждый кадр — отдельный диалог брифинга · Пробел / клик для следующего кадра',
    panelTag: (n) => `КАДР 0${n}`,
    clickNextPanel: 'Нажмите, чтобы открыть следующий кадр',
    choiceHeader: 'Решение командира перед боем',
    pageTab: (n) => `СТР. ${n}`,
    nextPageBtn: 'Следующая страница',
  },
  en: {
    pageCounter: (p, tp, c, tc) => `Pg ${p}/${tp} · Panel ${c}/${tc}`,
    revealPageBtn: 'Full Page',
    ribbonHint: 'Each panel is a separate briefing dialogue · Space / Click for next panel',
    panelTag: (n) => `PANEL 0${n}`,
    clickNextPanel: 'Click to reveal the next panel',
    choiceHeader: 'Commander’s Pre-Battle Decision',
    pageTab: (n) => `PG ${n}`,
    nextPageBtn: 'Next Page',
  },
  uk: {
    pageCounter: (p, tp, c, tc) => `Стор. ${p}/${tp} · Кадр ${c}/${tc}`,
    revealPageBtn: 'Уся сторінка',
    ribbonHint: 'Кожен кадр — окремий діалог брифінгу · Пробіл / клік для наступного кадру',
    panelTag: (n) => `КАДР 0${n}`,
    clickNextPanel: 'Натисніть, щоб відкрити наступний кадр',
    choiceHeader: 'Рішення командира перед боєм',
    pageTab: (n) => `СТОР. ${n}`,
    nextPageBtn: 'Наступна сторінка',
  },
};

const PANELS_PER_PAGE = 4;

const PANEL_SPANS = [
  'md:col-span-7',
  'md:col-span-5',
  'md:col-span-5',
  'md:col-span-7',
];

function MangaMoodOverlay({
  graphic,
  isRight,
  panelKey,
}: {
  graphic: MangaMoodGraphic;
  isRight: boolean;
  panelKey: string;
}) {
  if (graphic === 'speedlines') {
    const cx = isRight ? 82 : 18;
    const rays = Array.from({ length: 28 }, (_, i) => {
      const deg = (i * 360) / 28 + (i % 2 === 0 ? 1.5 : -1.5);
      const rad = (deg * Math.PI) / 180;
      const x1 = cx + Math.cos(rad) * 34;
      const y1 = 50 + Math.sin(rad) * 34;
      const x2 = cx + Math.cos(rad) * 115;
      const y2 = 50 + Math.sin(rad) * 115;
      return { x1, y1, x2, y2, w: i % 3 === 0 ? 1.15 : 0.55 };
    });
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-45 mix-blend-multiply"
      >
        {rays.map((r, idx) => (
          <line
            key={idx}
            x1={r.x1}
            y1={r.y1}
            x2={r.x2}
            y2={r.y2}
            stroke="#141210"
            strokeWidth={r.w}
          />
        ))}
      </svg>
    );
  }

  if (graphic === 'sunburst') {
    const cx = isRight ? 78 : 22;
    const cy = 20;
    const gradId = `sun-fade-${panelKey}`;
    const beams = Array.from({ length: 14 }, (_, i) => {
      const a1 = ((i * (360 / 14) - 2.6) * Math.PI) / 180;
      const a2 = ((i * (360 / 14) + 2.6) * Math.PI) / 180;
      const x1 = cx + Math.cos(a1) * 130;
      const y1 = cy + Math.sin(a1) * 130;
      const x2 = cx + Math.cos(a2) * 130;
      const y2 = cy + Math.sin(a2) * 130;
      return `M${cx},${cy} L${x1.toFixed(1)},${y1.toFixed(1)} L${x2.toFixed(1)},${y2.toFixed(1)} Z`;
    });
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-22 mix-blend-screen"
      >
        <defs>
          <radialGradient id={gradId} cx={`${cx}%`} cy={`${cy}%`} r="72%">
            <stop offset="0%" stopColor="#FFF1C2" stopOpacity="0.95" />
            <stop offset="65%" stopColor="#FFE196" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#FFE196" stopOpacity="0" />
          </radialGradient>
        </defs>
        {beams.map((d, idx) => (
          <path key={idx} d={d} fill={`url(#${gradId})`} />
        ))}
      </svg>
    );
  }

  if (graphic === 'tactical_grid') {
    const patId = `tac-grid-${panelKey}`;
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 400 220"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-40"
      >
        <defs>
          <pattern id={patId} width="28" height="28" patternUnits="userSpaceOnUse">
            <path
              d="M 28 0 L 0 0 0 28"
              fill="none"
              stroke="rgba(230, 242, 255, 0.34)"
              strokeWidth="0.7"
            />
          </pattern>
        </defs>
        <rect width="400" height="220" fill={`url(#${patId})`} />
        {/* Delicate artillery sight corners */}
        <path
          d="M14 26 V14 H26 M374 14 H386 V26 M14 194 V206 H26 M374 206 H386 V194"
          fill="none"
          stroke="rgba(248, 240, 214, 0.72)"
          strokeWidth="1.6"
        />
        <circle
          cx={isRight ? 74 : 326}
          cy={54}
          r={24}
          fill="none"
          stroke="rgba(248, 240, 214, 0.48)"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
      </svg>
    );
  }

  if (graphic === 'radio_wave') {
    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(255,230,220,0.09) 0px, rgba(255,230,220,0.09) 1px, transparent 1px, transparent 4px)',
        }}
      >
        <svg
          viewBox="0 0 400 60"
          preserveAspectRatio="none"
          className="absolute top-2 inset-x-0 w-full h-11 opacity-55"
        >
          <polyline
            fill="none"
            stroke="#FF8F8F"
            strokeWidth="1.5"
            points="0,30 35,30 48,14 60,46 72,22 86,36 105,30 170,30 184,18 196,44 210,12 224,48 238,26 252,30 320,30 334,20 346,42 360,30 400,30"
          />
        </svg>
      </div>
    );
  }

  if (graphic === 'halftone_tense') {
    const patId = `ht-tense-${panelKey}`;
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 400 220"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-35 mix-blend-multiply"
      >
        <defs>
          <pattern id={patId} width="6" height="6" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.2" fill="#181210" />
          </pattern>
          <linearGradient id={`${patId}-mask`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="white" stopOpacity="0.9" />
            <stop offset="38%" stopColor="white" stopOpacity="0" />
            <stop offset="72%" stopColor="white" stopOpacity="0" />
            <stop offset="100%" stopColor="white" stopOpacity="0.7" />
          </linearGradient>
          <mask id={`${patId}-m`}>
            <rect width="400" height="220" fill={`url(#${patId}-mask)`} />
          </mask>
        </defs>
        <rect width="400" height="220" fill={`url(#${patId})`} mask={`url(#${patId}-m)`} />
      </svg>
    );
  }

  // watercolor_calm: delicate paper grain vignette
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none opacity-25 mix-blend-overlay"
      style={{
        backgroundImage:
          'radial-gradient(rgba(255,248,232,0.55) 0.75px, transparent 0.75px)',
        backgroundSize: '8px 8px',
      }}
    />
  );
}

export function MangaBriefing({
  scene,
  missionTheme,
  tacticalMapImage,
  onApplyChoice,
  onComplete,
}: MangaBriefingProps) {
  const { locale, t, tx } = useI18n();
  const copy = MANGA_COPY[locale];
  // Number of dialogue panels revealed so far (1..scene.lines.length)
  const [revealedCount, setRevealedCount] = useState(1);
  const [selectedChoice, setSelectedChoice] = useState<StoryChoice | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setRevealedCount(1);
    setSelectedChoice(null);
  }, [scene.id]);

  const totalLines = scene.lines.length;
  const allLinesRevealed = revealedCount >= totalLines;
  const needsChoice = Boolean(scene.choice && allLinesRevealed && !selectedChoice);
  const readyToStart = allLinesRevealed && (!scene.choice || Boolean(selectedChoice));

  const totalPages = Math.max(1, Math.ceil(totalLines / PANELS_PER_PAGE));
  const currentPageIndex = Math.min(
    totalPages - 1,
    Math.floor(Math.max(0, revealedCount - 1) / PANELS_PER_PAGE),
  );
  const pageStart = currentPageIndex * PANELS_PER_PAGE;
  const pageEnd = Math.min(totalLines, pageStart + PANELS_PER_PAGE);
  const pageLines = scene.lines.slice(pageStart, pageEnd);

  const headerArt = getSceneHeaderBackdrop(scene, missionTheme, tacticalMapImage);

  const handleNextPanel = () => {
    if (needsChoice) return;
    if (revealedCount < totalLines) {
      setRevealedCount((n) => Math.min(totalLines, n + 1));
    } else if (readyToStart) {
      onComplete();
    }
  };

  const handleRevealCurrentPage = () => {
    if (revealedCount < pageEnd) {
      setRevealedCount(pageEnd);
    } else if (revealedCount < totalLines) {
      setRevealedCount(totalLines);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (needsChoice) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        handleNextPanel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handlePickChoice = (choice: StoryChoice) => {
    setSelectedChoice(choice);
    onApplyChoice(choice);
  };

  return (
    <div
      data-testid="manga-briefing"
      className="relative w-full h-full overflow-y-auto bg-[#12100E] text-[#141210] select-none flex flex-col items-center px-3 py-3 md:px-6 md:py-4"
    >
      {/* Atmospheric watercolor-art studio backdrop behind the comic page */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        {!failedImages[headerArt.imageSrc] ? (
          <img
            src={headerArt.imageSrc}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() =>
              setFailedImages((prev) => ({ ...prev, [headerArt.imageSrc]: true }))
            }
            className="w-full h-full object-cover scale-105 opacity-25 blur-[6px] saturate-90"
          />
        ) : (
          <div
            className="w-full h-full opacity-30"
            style={{ backgroundImage: headerArt.fallbackGradient }}
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 40%, rgba(18,16,14,0.35), rgba(12,10,8,0.88)), radial-gradient(rgba(232, 222, 198, 0.14) 1px, transparent 1px)',
            backgroundSize: '100% 100%, 12px 12px',
          }}
        />
      </div>

      {/* Comic Page Sheet */}
      <div className="relative z-10 w-full max-w-[1260px] flex-1 flex flex-col bg-[#F5EFE0] border-[3px] border-[#141210] shadow-[0_22px_56px_rgba(0,0,0,0.82)]">
        {/* Top Manga Editorial Header Strip */}
        <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#141210] text-[#F6F0E0] border-b-[3px] border-[#141210]">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex items-center gap-1.5 bg-[#B8282E] text-[#FFF8E8] px-2.5 py-0.5 text-[11px] font-bold tracking-[0.16em] uppercase border border-[#F6F0E0]/40 whitespace-nowrap shrink-0">
              <BookOpen className="w-3.5 h-3.5" />
              {t('mangaBadge')}
            </span>
            <span className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#DFB970] font-semibold whitespace-nowrap shrink-0">
              {tx(scene.chapterLabel)}
            </span>
            <h1 className="font-display text-base md:text-lg font-bold text-[#FAF2DF] truncate">
              {tx(scene.title)}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <span className="text-[11px] font-mono-tabular tracking-wider text-[#C8BFA8] px-2 whitespace-nowrap">
              {copy.pageCounter(
                currentPageIndex + 1,
                totalPages,
                Math.min(revealedCount, totalLines),
                totalLines,
              )}
            </span>
            {revealedCount < totalLines && (
              <button
                type="button"
                data-testid="manga-reveal-page-btn"
                onClick={handleRevealCurrentPage}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#2A2520] hover:bg-[#3A332C] text-[#F2E6CB] border border-[#6E614D] text-[11px] font-semibold tracking-wider cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <Layers className="w-3.5 h-3.5" />
                {copy.revealPageBtn}
              </button>
            )}
            <LanguageSwitcher compact />
            <button
              type="button"
              data-testid="manga-skip-btn"
              onClick={onComplete}
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#F6F0E0]/12 hover:bg-[#F6F0E0]/22 text-[#FAF2DF] border border-[#F6F0E0]/40 text-[11px] font-semibold tracking-wider cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <FastForward className="w-3.5 h-3.5" />
              {t('mangaSkipBtn')}
            </button>
          </div>
        </header>

        {/* Subtitle / Operational Setting Ribbon */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-1.5 bg-[#EAE0C8] border-b-2 border-[#141210] text-xs">
          <div className="font-semibold text-[#2E261E] tracking-wide">
            {tx(scene.location)} · {tx(scene.date)}
          </div>
          <div className="text-[11px] text-[#5B4F40] font-mono-tabular">{copy.ribbonHint}</div>
        </div>

        {/* Asymmetric Seinen Manga Panel Grid */}
        <div className="flex-1 p-3 md:p-4 grid grid-cols-1 md:grid-cols-12 gap-3.5 auto-rows-fr">
          {pageLines.map((line, localIdx) => {
            const globalIdx = pageStart + localIdx;
            const isRevealed = globalIdx < revealedCount;
            const isActiveNewest = globalIdx === revealedCount - 1;
            const spanClass = PANEL_SPANS[localIdx % PANEL_SPANS.length];
            const isRight = line.side === 'right';
            const isCenter = line.side === 'center';
            const panelArt = resolveMangaPanelArt(
              scene,
              line,
              globalIdx,
              missionTheme,
              tacticalMapImage,
            );
            const imgFailed = Boolean(failedImages[panelArt.imageSrc]);

            if (!isRevealed) {
              return (
                <button
                  key={`${scene.id}-locked-${globalIdx}`}
                  type="button"
                  onClick={handleNextPanel}
                  className={`${spanClass} group relative min-h-[215px] border-[3px] border-dashed border-[#141210]/45 bg-[#201C18] overflow-hidden flex flex-col items-center justify-center gap-2 cursor-pointer transition-all`}
                >
                  {/* Muted ink-sketch preview of the upcoming panel artwork */}
                  {!imgFailed ? (
                    <img
                      src={panelArt.imageSrc}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [panelArt.imageSrc]: true }))
                      }
                      style={{ objectPosition: panelArt.objectPosition }}
                      className="absolute inset-0 w-full h-full object-cover opacity-25 grayscale sepia-[0.35] blur-[2px] group-hover:opacity-35 group-hover:scale-105 transition-all duration-200"
                    />
                  ) : (
                    <div
                      className="absolute inset-0 opacity-30"
                      style={{ backgroundImage: panelArt.fallbackGradient }}
                    />
                  )}
                  <div
                    className="absolute inset-0 bg-[#F4ECD8]/72 group-hover:bg-[#F4ECD8]/62 transition-colors duration-200"
                    style={{
                      backgroundImage:
                        'radial-gradient(rgba(20,18,16,0.14) 1px, transparent 1px)',
                      backgroundSize: '8px 8px',
                    }}
                  />
                  <span className="relative z-10 px-2.5 py-0.5 bg-[#141210] text-[#FAF2DF] text-[11px] font-mono-tabular font-bold tracking-[0.2em]">
                    {copy.panelTag(globalIdx + 1)}
                  </span>
                  <span className="relative z-10 text-xs font-semibold text-[#1F1A14] bg-[#FAF4E4]/90 px-3 py-1 border border-[#141210]/30">
                    {copy.clickNextPanel}
                  </span>
                </button>
              );
            }

            return (
              <article
                key={`${scene.id}-panel-${globalIdx}`}
                data-testid="manga-panel"
                onClick={() => {
                  if (globalIdx === revealedCount - 1 && revealedCount < totalLines) {
                    handleNextPanel();
                  }
                }}
                style={{
                  backgroundImage: panelArt.fallbackGradient,
                }}
                className={`${spanClass} relative min-h-[225px] bg-[#241E19] border-[3px] border-[#141210] shadow-[5px_5px_0_#141210] overflow-hidden flex flex-col justify-between p-3 transition-transform duration-200 ${
                  isActiveNewest ? 'ring-2 ring-[#B8282E] ring-offset-2 ring-offset-[#F5EFE0]' : ''
                }`}
              >
                {/* Layer 1: High-Resolution Watercolor & Manga-Ink Scenic Artwork */}
                {!imgFailed && (
                  <img
                    src={panelArt.imageSrc}
                    alt={tx(panelArt.alt)}
                    data-testid="manga-panel-bg"
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [panelArt.imageSrc]: true }))
                    }
                    style={{
                      objectPosition: panelArt.objectPosition,
                      transform: `${panelArt.flipX ? 'scaleX(-1) ' : ''}scale(${panelArt.zoomScale})`,
                      filter: panelArt.imageFilter,
                    }}
                    className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none transition-transform duration-300"
                  />
                )}

                {/* Layer 2: Measured Watercolor-Ink Contrast Scrim & Editorial Edge Frame */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none"
                  style={{ backgroundImage: panelArt.scrimGradient }}
                />

                {/* Layer 3: Mood-Driven Seinen Manga Graphic Overlay (Speedlines / Sunburst / Grid / Radio) */}
                <MangaMoodOverlay
                  graphic={panelArt.moodGraphic}
                  isRight={isRight}
                  panelKey={`${scene.id}-${globalIdx}`}
                />

                {/* Crisp inner comic ink hairline */}
                <div
                  aria-hidden="true"
                  className="absolute inset-[4px] pointer-events-none border border-[#FAF2DF]/35"
                />

                {/* Top Strip: Frame Number + Radio Indicator + Dramatic Manga SFX Stamp */}
                <div className="relative z-20 flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <div className="inline-flex items-center bg-[#141210]/92 text-[#FAF2DF] px-2 py-0.5 text-[10px] font-mono-tabular font-bold tracking-[0.18em] border border-[#FAF2DF]/25">
                      {copy.panelTag(globalIdx + 1)}
                    </div>
                    {panelArt.isRadioIntercept && (
                      <div className="inline-flex items-center bg-[#8C1D22]/95 text-[#FFF3EE] px-2 py-0.5 text-[10px] font-mono-tabular font-bold tracking-[0.14em] border border-[#FFB8B8]/40">
                        {t('mangaRadioTag')}
                      </div>
                    )}
                  </div>

                  {line.sfx && (
                    <div className="font-display font-black italic text-sm md:text-base tracking-wider text-[#B8282E] -rotate-2 px-2 py-0.5 bg-[#FFFBF0]/95 border-2 border-[#141210] shadow-[2px_2px_0_#141210]">
                      {tx(line.sfx)}
                    </div>
                  )}
                </div>

                {/* Middle/Bottom Body: Character Portrait Box + Crisp Comic Speech Balloon */}
                <div
                  className={`relative z-10 flex items-end gap-3 mt-5 flex-1 ${
                    isRight ? 'flex-row-reverse' : 'flex-row'
                  }`}
                >
                  {/* Character Manga Portrait Frame */}
                  {line.portrait && !isCenter && (
                    <div className="relative shrink-0 w-[96px] sm:w-[112px] h-[134px] border-[2.5px] border-[#141210] bg-[#1C1814] shadow-[4px_4px_0_rgba(20,18,16,0.88)] overflow-hidden">
                      <img
                        src={line.portrait}
                        alt={tx(line.speaker)}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top contrast-110 saturate-95"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-[#141210]/92 px-1.5 py-0.5 text-center border-t border-[#FAF2DF]/20">
                        <div className="text-[10px] font-bold text-[#FAF2DF] leading-tight truncate">
                          {tx(line.speaker)}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Comic Speech Balloon with Directional Ink Tail */}
                  <div className="relative flex-1 self-end pb-0.5">
                    <div className="relative bg-[#FFFDF7]/95 backdrop-blur-[2px] border-[2.5px] border-[#141210] px-3.5 py-2.5 shadow-[4px_4px_0_rgba(20,18,16,0.45)]">
                      {/* Speaker Header inside balloon */}
                      <div className="flex flex-wrap items-baseline justify-between gap-1 mb-1 pb-1 border-b border-[#141210]/18">
                        <span className="font-display text-xs md:text-sm font-bold text-[#141210] tracking-wide">
                          {tx(line.speaker)}
                        </span>
                        <span className="text-[10px] font-semibold text-[#64523E] tracking-wide">
                          {tx(line.role)}
                        </span>
                      </div>
                      <p className="text-xs md:text-[13.5px] leading-snug font-medium text-[#181512]">
                        {locale === 'en' ? `"${tx(line.text)}"` : `«${tx(line.text)}»`}
                      </p>

                      {/* Crisp SVG comic speech-balloon pointer tail */}
                      {!isCenter && line.portrait && (
                        <svg
                          viewBox="0 0 18 16"
                          className={`absolute bottom-5 w-4 h-4 pointer-events-none ${
                            isRight ? '-right-[14px]' : '-left-[14px] -scale-x-100'
                          }`}
                        >
                          <path
                            d="M0 2 L16 8 L0 14 Z"
                            fill="#FFFDF7"
                            stroke="#141210"
                            strokeWidth="2.5"
                            strokeLinejoin="miter"
                          />
                          <line x1="0" y1="3" x2="0" y2="13" stroke="#FFFDF7" strokeWidth="3.5" />
                        </svg>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Climax Tactical Decision Panel (when scene.choice exists) */}
        {scene.choice && allLinesRevealed && (
          <div className="mx-3 md:mx-4 mb-3 p-3.5 bg-[#1B1713] text-[#FAF2DF] border-[3px] border-[#141210] shadow-[4px_4px_0_#B8282E]">
            {!selectedChoice ? (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <span className="text-[11px] font-mono-tabular uppercase tracking-[0.18em] text-[#E6BC6A] font-bold">
                    {copy.choiceHeader}
                  </span>
                  <span className="text-xs font-display font-bold text-[#FAF2DF]">
                    {tx(scene.choice.prompt)}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {scene.choice.options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handlePickChoice(opt)}
                      className="text-left p-3 bg-[#F6F0E0] hover:bg-[#FFF9EB] text-[#141210] border-2 border-[#DFB970] cursor-pointer transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-display text-sm font-bold">{tx(opt.label)}</span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 bg-[#1E446E] text-white whitespace-nowrap shrink-0">
                          {tx(opt.consequenceHint)}
                        </span>
                      </div>
                      <p className="text-xs text-[#433A30]">{tx(opt.chronicleNote)}</p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {selectedChoice.responseLine.portrait && (
                    <img
                      src={selectedChoice.responseLine.portrait}
                      alt={tx(selectedChoice.responseLine.speaker)}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 object-cover object-top border-2 border-[#DFB970]"
                    />
                  )}
                  <div>
                    <div className="text-[11px] font-bold tracking-wider text-[#E6BC6A]">
                      {tx(selectedChoice.responseLine.speaker)} ·{' '}
                      {tx(selectedChoice.consequenceHint)}
                    </div>
                    <div className="text-sm text-[#FAF2DF]">
                      {locale === 'en'
                        ? `"${tx(selectedChoice.responseLine.text)}"`
                        : `«${tx(selectedChoice.responseLine.text)}»`}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Bottom Manga Controls Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#EAE0C8] border-t-[3px] border-[#141210]">
          {/* Page selector controls */}
          <div className="flex items-center gap-2">
            {Array.from({ length: totalPages }).map((_, idx) => (
              <button
                key={`page-${idx}`}
                type="button"
                onClick={() => {
                  const targetCount = Math.min(totalLines, idx * PANELS_PER_PAGE + 1);
                  setRevealedCount(
                    Math.max(targetCount, Math.min(totalLines, (idx + 1) * PANELS_PER_PAGE)),
                  );
                }}
                className={`px-2.5 py-1 text-[11px] font-mono-tabular font-bold border-2 border-[#141210] cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  idx === currentPageIndex
                    ? 'bg-[#141210] text-[#FAF2DF]'
                    : 'bg-[#FCF8EE] text-[#141210] hover:bg-[#DFD2B6]'
                }`}
              >
                {copy.pageTab(idx + 1)}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            {!allLinesRevealed ? (
              <button
                type="button"
                data-testid="manga-next-panel-btn"
                onClick={handleNextPanel}
                className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#1E446E] hover:bg-[#28568A] text-[#FAF2DF] border-2 border-[#141210] shadow-[3px_3px_0_#141210] text-xs md:text-sm font-bold uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                {revealedCount === pageEnd ? copy.nextPageBtn : t('mangaNextPanelBtn')}
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                data-testid="manga-start-mission-btn"
                disabled={needsChoice}
                onClick={onComplete}
                className={`inline-flex items-center gap-1.5 px-6 py-2 border-2 border-[#141210] shadow-[3px_3px_0_#141210] text-xs md:text-sm font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
                  needsChoice
                    ? 'bg-[#8A7F6E] text-[#E5DEC9] cursor-not-allowed'
                    : 'bg-[#B8282E] hover:bg-[#D1333A] text-[#FFF8E8] cursor-pointer'
                }`}
              >
                {t('briefingStartBtn')}
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
