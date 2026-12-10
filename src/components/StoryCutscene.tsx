import { useEffect, useState } from 'react';
import { ChevronRight, FastForward } from 'lucide-react';
import { GAME_ASSETS } from '../game/data';
import type { Locale } from '../game/i18n';
import type { StoryChoice, StoryScene } from '../game/types';
import { useI18n } from '../i18n/I18nContext';
import { LanguageSwitcher } from './LanguageSwitcher';

interface StoryCutsceneProps {
  scene: StoryScene;
  onApplyChoice: (choice: StoryChoice) => void;
  onComplete: () => void;
}

const STORY_COPY: Record<
  Locale,
  {
    toChoiceBtn: string;
    leftCharAlt: string;
    rightCharAlt: string;
    choiceHeader: string;
    choiceRecorded: string;
    showFullBtn: string;
    returnHubBtn: string;
  }
> = {
  ru: {
    toChoiceBtn: 'К решению',
    leftCharAlt: 'Персонаж слева',
    rightCharAlt: 'Персонаж справа',
    choiceHeader: 'Политическое и тактическое решение',
    choiceRecorded: 'Решение принято',
    showFullBtn: 'Показать полностью',
    returnHubBtn: 'Вернуться в штаб',
  },
  en: {
    toChoiceBtn: 'To Decision',
    leftCharAlt: 'Character on left',
    rightCharAlt: 'Character on right',
    choiceHeader: 'Political & Tactical Decision',
    choiceRecorded: 'Decision made',
    showFullBtn: 'Reveal Full Text',
    returnHubBtn: 'Return to HQ',
  },
  uk: {
    toChoiceBtn: 'До рішення',
    leftCharAlt: 'Персонаж ліворуч',
    rightCharAlt: 'Персонаж праворуч',
    choiceHeader: 'Політичне та тактичне рішення',
    choiceRecorded: 'Рішення ухвалено',
    showFullBtn: 'Показати повністю',
    returnHubBtn: 'Повернутися до штабу',
  },
};

const ATMOSPHERE_STYLES: Record<StoryScene['atmosphere'], string> = {
  dawn: 'linear-gradient(135deg, rgba(31, 46, 66, 0.82) 0%, rgba(82, 68, 56, 0.72) 48%, rgba(164, 122, 78, 0.68) 100%)',
  dusk: 'linear-gradient(135deg, rgba(36, 28, 32, 0.84) 0%, rgba(92, 50, 40, 0.74) 52%, rgba(154, 92, 56, 0.68) 100%)',
  night: 'linear-gradient(135deg, rgba(14, 21, 32, 0.9) 0%, rgba(26, 39, 56, 0.82) 52%, rgba(42, 58, 76, 0.78) 100%)',
  fortress: 'linear-gradient(135deg, rgba(24, 21, 19, 0.88) 0%, rgba(56, 44, 39, 0.78) 50%, rgba(96, 52, 42, 0.74) 100%)',
};

export function StoryCutscene({ scene, onApplyChoice, onComplete }: StoryCutsceneProps) {
  const { locale, t, tx } = useI18n();
  const copy = STORY_COPY[locale];
  const [lineIndex, setLineIndex] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<StoryChoice | null>(null);
  const [showingChoicePrompt, setShowingChoicePrompt] = useState(false);
  const [visibleChars, setVisibleChars] = useState(0);

  // Reset when scene changes
  useEffect(() => {
    setLineIndex(0);
    setSelectedChoice(null);
    setShowingChoicePrompt(false);
    setVisibleChars(0);
  }, [scene.id]);

  const activeLine = selectedChoice
    ? {
        speaker: selectedChoice.responseLine.speaker,
        role: selectedChoice.responseLine.role,
        portrait: selectedChoice.responseLine.portrait,
        side: 'left' as const,
        text: selectedChoice.responseLine.text,
      }
    : scene.lines[Math.min(lineIndex, scene.lines.length - 1)];

  const fullText = tx(activeLine?.text ?? '');

  // Subtle fast typewriter effect
  useEffect(() => {
    setVisibleChars(0);
    if (!fullText) return;
    let count = 0;
    const id = window.setInterval(() => {
      count += 4;
      if (count >= fullText.length) {
        setVisibleChars(fullText.length);
        window.clearInterval(id);
      } else {
        setVisibleChars(count);
      }
    }, 16);
    return () => window.clearInterval(id);
  }, [fullText, lineIndex, selectedChoice]);

  const handleAdvance = () => {
    if (showingChoicePrompt) return;
    if (visibleChars < fullText.length) {
      setVisibleChars(fullText.length);
      return;
    }
    if (selectedChoice) {
      onComplete();
      return;
    }
    if (lineIndex + 1 < scene.lines.length) {
      setLineIndex((n) => n + 1);
    } else if (scene.choice) {
      setShowingChoicePrompt(true);
    } else {
      onComplete();
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (showingChoicePrompt) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        handleAdvance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Track left and right portraits visible in scene
  const leftPortrait =
    activeLine?.side === 'left'
      ? activeLine.portrait
      : scene.lines.find((l) => l.side === 'left' && l.portrait)?.portrait;
  const rightPortrait =
    activeLine?.side === 'right'
      ? activeLine.portrait
      : scene.lines.find((l) => l.side === 'right' && l.portrait)?.portrait;

  return (
    <div
      data-testid="story-cutscene"
      className="relative w-full h-full overflow-hidden flex flex-col justify-between select-none bg-[#1C1814]"
    >
      {/* Painterly watercolor alpine backdrop image under atmospheric tint */}
      <img
        src={GAME_ASSETS.titleBg}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-right scale-105 opacity-45 pointer-events-none"
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: ATMOSPHERE_STYLES[scene.atmosphere] }}
      />
      {/* Painterly watercolor texture wash & diagonal ink hatch */}
      <div className="absolute inset-0 sketch-hatch opacity-30 pointer-events-none" />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 35%, rgba(245, 232, 200, 0.12) 0%, rgba(14, 12, 10, 0.72) 100%)',
        }}
      />

      {/* Top Chapter Header Strip */}
      <header className="relative z-20 flex items-center justify-between gap-3 px-8 pt-6 pb-3">
        <div>
          <p className="text-xs font-medium tracking-wider text-[#E2C27D]">
            {tx(scene.chapterLabel)} · {tx(scene.date)}
          </p>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-[#F7F0DF]">
            {tx(scene.title)}
          </h1>
          <p className="text-xs text-[#D6CBB4]/85">{tx(scene.location)}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <LanguageSwitcher compact />
          <button
            type="button"
            onClick={() => {
              if (scene.choice && !selectedChoice) {
                setShowingChoicePrompt(true);
              } else {
                onComplete();
              }
            }}
            className="px-4 py-2 bg-[#1A1714]/80 hover:bg-[#2A241E] border border-[#D4B475]/45 text-[#EFE6D2] text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>{scene.choice && !selectedChoice ? copy.toChoiceBtn : t('storySkipBtn')}</span>
            <FastForward className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Character Portrait Stage (Mature Anime Watercolor Portraits) */}
      <div className="relative z-10 flex-1 flex items-end justify-center gap-12 md:gap-28 px-8 pb-4 overflow-hidden">
        {leftPortrait && (
          <div
            className={`transition-all duration-200 transform ${
              activeLine?.side === 'left'
                ? 'opacity-100 scale-100 translate-y-0'
                : 'opacity-45 scale-95 translate-y-2'
            }`}
          >
            <div className="w-44 md:w-64 aspect-[3/4] border-2 border-[#D7BA80]/60 bg-[#F2E9D5] shadow-2xl overflow-hidden">
              <img
                src={leftPortrait}
                alt={activeLine?.side === 'left' ? tx(activeLine.speaker) : copy.leftCharAlt}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            </div>
          </div>
        )}

        {rightPortrait && (
          <div
            className={`transition-all duration-200 transform ${
              activeLine?.side === 'right'
                ? 'opacity-100 scale-100 translate-y-0'
                : 'opacity-45 scale-95 translate-y-2'
            }`}
          >
            <div className="w-44 md:w-64 aspect-[3/4] border-2 border-[#D7BA80]/60 bg-[#F2E9D5] shadow-2xl overflow-hidden">
              <img
                src={rightPortrait}
                alt={activeLine?.side === 'right' ? tx(activeLine.speaker) : copy.rightCharAlt}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Parchment Dialogue Box OR Political Choice Panel */}
      <div className="relative z-20 px-6 md:px-14 pb-7">
        {showingChoicePrompt && scene.choice ? (
          <div className="max-w-4xl mx-auto parchment-surface text-[#211C17] border-2 border-[#7E6338] shadow-2xl p-6">
            <p className="text-xs font-semibold text-[#8F2524] tracking-wide mb-1">
              {copy.choiceHeader}
            </p>
            <h2 className="font-display text-xl md:text-2xl font-bold text-[#211C17] mb-4">
              {tx(scene.choice.prompt)}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {scene.choice.options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onApplyChoice(opt);
                    setSelectedChoice(opt);
                    setShowingChoicePrompt(false);
                  }}
                  className="text-left p-4 bg-[#E6DAC0] hover:bg-[#DDD0B2] border border-[#7E6338]/70 hover:border-[#1C3F60] transition-colors cursor-pointer flex flex-col justify-between gap-2"
                >
                  <span className="font-semibold text-sm md:text-base text-[#1D1813]">
                    {tx(opt.label)}
                  </span>
                  <span className="text-xs font-mono-tabular text-[#1C3F60] font-medium">
                    {tx(opt.consequenceHint)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto parchment-surface text-[#211C17] border-2 border-[#7E6338] shadow-2xl px-7 py-5">
            <div className="flex items-baseline justify-between gap-4 border-b border-[#7E6338]/30 pb-2 mb-3">
              <div className="flex items-baseline gap-3">
                <span className="font-display text-2xl font-bold text-[#1C3F60]">
                  {tx(activeLine?.speaker ?? '')}
                </span>
                <span className="text-xs text-[#615545]">{tx(activeLine?.role ?? '')}</span>
              </div>
              <span className="text-xs font-mono-tabular text-[#615545]">
                {selectedChoice ? copy.choiceRecorded : `${lineIndex + 1} / ${scene.lines.length}`}
              </span>
            </div>

            <p className="text-[15px] md:text-base leading-relaxed text-[#241E18] min-h-[3.5rem] max-w-[74ch]">
              {fullText.slice(0, visibleChars)}
            </p>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={handleAdvance}
                className="px-5 py-2 bg-[#1C3F60] hover:bg-[#25517A] text-[#F7F0DF] text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>
                  {visibleChars < fullText.length
                    ? copy.showFullBtn
                    : selectedChoice || (lineIndex + 1 >= scene.lines.length && !scene.choice)
                      ? scene.timing === 'pre'
                        ? t('briefingStartBtn')
                        : copy.returnHubBtn
                      : t('storyNextBtn')}
                </span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
