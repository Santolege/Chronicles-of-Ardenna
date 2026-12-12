import { useEffect } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import type { DifficultyId } from '../game/types';
import { useI18n } from '../i18n/I18nContext';
import { LanguageSwitcher } from './LanguageSwitcher';
import { TitleDiorama3D } from './TitleDiorama3D';

interface TitleScreenProps {
  hasSavedCampaign: boolean;
  hasAnySaveSlot?: boolean;
  difficulty?: DifficultyId;
  onChangeDifficulty?: (d: DifficultyId) => void;
  muted: boolean;
  onToggleMute: () => void;
  onStartNew: () => void;
  onContinue: () => void;
  onOpenHub: () => void;
  onLaunchTankMission?: () => void;
  onOpenSaves?: () => void;
}

export function TitleScreen({
  hasSavedCampaign,
  hasAnySaveSlot = false,
  difficulty = 'normal',
  onChangeDifficulty,
  muted,
  onToggleMute,
  onStartNew,
  onContinue,
  onOpenHub,
  onLaunchTankMission,
  onOpenSaves,
}: TitleScreenProps) {
  const { t, locale } = useI18n();

  // Enter / Space starts directly from Title Screen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        if (hasSavedCampaign) onContinue();
        else onStartNew();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasSavedCampaign, onContinue, onStartNew]);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#1D2430] select-none">
      {/* Live 3D WebGL Alpine Battlefield Diorama */}
      <TitleDiorama3D />

      {/* Measured contrast scrim over the calm left negative-space third */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(16, 22, 31, 0.84) 0%, rgba(18, 25, 36, 0.58) 38%, rgba(18, 25, 36, 0.08) 66%, rgba(18, 16, 13, 0.22) 100%)',
        }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-28 pointer-events-none"
        style={{
          background: 'linear-gradient(180deg, rgba(16,18,22,0) 0%, rgba(15,17,20,0.82) 100%)',
        }}
      />

      {/* Subtle archival sketchbook framing border */}
      <div className="absolute inset-4 border border-[#F2E9D5]/25 pointer-events-none" />
      <div className="absolute inset-5 border border-[#C79B4B]/20 pointer-events-none" />

      {/* Top-right Language Switcher & Audio Toggle */}
      <div className="absolute top-7 right-8 z-20 flex items-center gap-2.5">
        <LanguageSwitcher />
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? t('muteEnable') : t('muteDisable')}
          className="w-10 h-10 flex items-center justify-center bg-[#181C22]/85 border border-[#D4B475]/45 text-[#F2E9D5] hover:bg-[#242B35] hover:border-[#E2C282] transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Left-third negative-space Title Lockup & Actions */}
      <div className="relative z-10 h-full flex flex-col justify-center px-10 md:px-16 max-w-xl">
        {/* Bespoke inline SVG Ardenna Crest & Display Lockup */}
        <div className="mb-8">
          <svg
            viewBox="0 0 390 116"
            className="w-full max-w-[375px] h-auto overflow-visible"
            role="img"
            aria-label={t('gameTitleCrestAria')}
          >
            {/* Heraldic Edelweiss & Crossed Rifles Crest */}
            <g transform="translate(24, 24)">
              <polygon
                points="0,-20 18,-10 18,12 0,24 -18,12 -18,-10"
                fill="rgba(26, 52, 82, 0.9)"
                stroke="#D9B166"
                strokeWidth="1.6"
              />
              <polygon
                points="0,-13 11,-6 11,8 0,16 -11,8 -11,-6"
                fill="none"
                stroke="rgba(242, 233, 213, 0.45)"
                strokeWidth="0.9"
              />
              {/* 7th Squad Numeral */}
              <text
                x="0"
                y="6"
                textAnchor="middle"
                fill="#F4EBD6"
                fontFamily="Cormorant Garamond, Georgia, serif"
                fontWeight="700"
                fontSize="19"
              >
                VII
              </text>
            </g>

            {/* Brass divider line */}
            <line x1="56" y1="24" x2="365" y2="24" stroke="#D9B166" strokeWidth="1" strokeOpacity="0.65" />
            <text
              x="58"
              y="18"
              fill="#DFC48C"
              fontFamily="Manrope, sans-serif"
              fontWeight="600"
              fontSize="10.5"
              letterSpacing="2.2"
            >
              {t('gameSubtitleRibbon')}
            </text>

            {/* Main Display Title */}
            <text
              x="0"
              y="78"
              fill="#F8F1E1"
              fontFamily="Cormorant Garamond, Georgia, serif"
              fontWeight="700"
              fontSize={locale === 'en' ? '40' : '44'}
              letterSpacing="0.6"
            >
              {t('gameTitleMain')}
            </text>

            {/* Subtitle */}
            <text
              x="2"
              y="104"
              fill="#D9B56C"
              fontFamily="Cormorant Garamond, Georgia, serif"
              fontStyle="italic"
              fontWeight="600"
              fontSize="21"
              letterSpacing="1.2"
            >
              {t('gameTagline')}
            </text>
          </svg>
        </div>

        {/* Clean Action Stack */}
        <div className="flex flex-col items-start gap-3">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              if (hasSavedCampaign) onContinue();
              else onStartNew();
            }}
            className="min-w-[270px] px-7 py-3.5 bg-[#1C4268] hover:bg-[#245382] text-[#F8F1E1] border border-[#DFB970] font-semibold text-base tracking-wide transition-colors cursor-pointer text-left flex items-center justify-between gap-4 shadow-lg"
          >
            <span className="whitespace-nowrap">
              {hasSavedCampaign ? t('btnContinue') : t('btnStartCampaign')}
            </span>
            <span className="font-mono-tabular text-xs text-[#E8C884]">Enter</span>
          </button>

          {onLaunchTankMission && (
            <button
              type="button"
              data-testid="title-tank-mission-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onLaunchTankMission();
              }}
              className="min-w-[270px] px-7 py-2.5 bg-[#5E1D1B]/92 hover:bg-[#772623] text-[#FAF2E1] border border-[#DFB970]/80 font-semibold text-sm transition-colors cursor-pointer text-left flex items-center justify-between gap-3 shadow-md whitespace-nowrap"
            >
              <span>{t('btnTankMissionTitle')}</span>
              <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#F4D588]">
                {t('tagTanksOnly')}
              </span>
            </button>
          )}

          {hasAnySaveSlot && onOpenSaves && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSaves();
              }}
              className="min-w-[270px] px-7 py-2.5 bg-[#201A14]/90 hover:bg-[#2F261D] text-[#F2E4C4] border border-[#DFB970]/60 font-medium text-sm transition-colors cursor-pointer text-left whitespace-nowrap"
            >
              {t('btnLoadSavesSlots')}
            </button>
          )}

          {hasSavedCampaign ? (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onStartNew();
              }}
              className="min-w-[270px] px-7 py-2.5 bg-[#171C24]/85 hover:bg-[#232A36] text-[#E6DEC9] border border-[#F2E9D5]/25 font-medium text-sm transition-colors cursor-pointer text-left whitespace-nowrap"
            >
              {t('btnNewChronicle')}
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenHub();
              }}
              className="min-w-[270px] px-7 py-2.5 bg-[#171C24]/85 hover:bg-[#232A36] text-[#E6DEC9] border border-[#F2E9D5]/25 font-medium text-sm transition-colors cursor-pointer text-left whitespace-nowrap"
            >
              {t('btnOpenHub')}
            </button>
          )}

          {/* Compact 4-Tier Campaign Difficulty Selector */}
          {onChangeDifficulty && (
            <div
              data-testid="title-difficulty-selector"
              className="w-[270px] mt-1 bg-[#141921]/88 border border-[#D4B475]/40 p-2"
            >
              <div className="text-[10px] uppercase tracking-[0.16em] text-[#DFC48C] font-semibold mb-1.5">
                {t('difficultyLabel')}
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(['story', 'normal', 'hard', 'expert'] as DifficultyId[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    data-testid={`title-diff-${d}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onChangeDifficulty(d);
                    }}
                    className={`py-1 px-1 text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      difficulty === d
                        ? 'bg-[#1C4268] text-[#FAF2E1] border-[#DFB970]'
                        : 'bg-[#1D2430]/80 hover:bg-[#2A3342] text-[#D7CCB5] border-[#F2E9D5]/20'
                    }`}
                  >
                    {d === 'story'
                      ? t('diffStory')
                      : d === 'normal'
                        ? t('diffNormal')
                        : d === 'hard'
                          ? t('diffHard')
                          : t('diffExpert')}
                  </button>
                ))}
              </div>
              <div className="text-[10px] text-[#C8BEA8] mt-1 leading-tight">
                {difficulty === 'story'
                  ? t('diffDescStory')
                  : difficulty === 'normal'
                    ? t('diffDescNormal')
                    : difficulty === 'hard'
                      ? t('diffDescHard')
                      : t('diffDescExpert')}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Single flat control-hint line in bottom safe margin */}
      <div className="absolute inset-x-0 bottom-6 z-10 flex justify-center px-6 pointer-events-none">
        <p className="text-xs md:text-[13px] text-[#E8DEC8]/85 tracking-wide whitespace-nowrap truncate">
          {t('titleControlsHint')}
        </p>
      </div>
    </main>
  );
}
