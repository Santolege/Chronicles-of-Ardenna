import {
  CheckCircle2,
  CloudFog,
  CloudRain,
  Compass,
  Flag,
  Moon,
  ShieldAlert,
  Snowflake,
  Sparkles,
  Sun,
  Target,
  Wind,
} from 'lucide-react';
import type { BattleState, WeatherId } from '../game/types';
import type { Locale } from '../game/i18n';
import { useI18n } from '../i18n/I18nContext';
import { FactionCrest } from './FactionCrest';

interface MissionBriefingModalProps {
  battle: BattleState;
  isStartOfMission: boolean;
  onStart: () => void;
}

const MODAL_COPY: Record<
  Locale,
  {
    enemyLabel: string;
    enemyName: string;
    tacticalMapHeader: string;
    tanksVs: (allied: number, enemy: number) => string;
    tacticalMapAlt: (title: string) => string;
    completedCount: (done: number, total: number) => string;
    progressExp: (cur: number, target: number, exp: number) => string;
    weatherEffect: string;
    secretsDesc: string;
    secretsFound: (found: number, total: number) => string;
    footerTipPrefix: string;
    footerTipHold: string;
    footerTipMid: string;
  }
> = {
  ru: {
    enemyLabel: 'Противник',
    enemyName: 'Империя Кронос',
    tacticalMapHeader: 'Тактическая карта сектора',
    tanksVs: (a, e) => `${a} союзн. танков против ${e} имперск. танков`,
    tacticalMapAlt: (title) => `Тактическая карта: ${title}`,
    completedCount: (d, n) => `Выполнено: ${d}/${n}`,
    progressExp: (c, n, exp) => `Прогресс: ${c}/${n} · +${exp} опыта`,
    weatherEffect: 'Эффект:',
    secretsDesc:
      'На карте спрятаны тайники и секретные разведпакеты (светящиеся золотые/этеритовые кристаллы). Подведите бойца вплотную, чтобы забрать тактический бонус и награду.',
    secretsFound: (f, n) => `Найдено: ${f} из ${n}`,
    footerTipPrefix: 'Подсказка: удерживайте базу противника',
    footerTipHold: '2 хода подряд',
    footerTipMid: 'для досрочной победы · Быстрое сохранение',
  },
  en: {
    enemyLabel: 'Opposing Force',
    enemyName: 'Empire of Kronos',
    tacticalMapHeader: 'Sector Tactical Map',
    tanksVs: (a, e) => `${a} Allied Tanks vs ${e} Imperial Tanks`,
    tacticalMapAlt: (title) => `Tactical map: ${title}`,
    completedCount: (d, n) => `Completed: ${d}/${n}`,
    progressExp: (c, n, exp) => `Progress: ${c}/${n} · +${exp} EXP`,
    weatherEffect: 'Effect:',
    secretsDesc:
      'Caches and secret intel packets (glowing gold/aetherite crystals) are hidden across the battlefield. Move a unit adjacent to collect the tactical bonus and reward.',
    secretsFound: (f, n) => `Found: ${f} of ${n}`,
    footerTipPrefix: 'Tip: hold the enemy main camp for',
    footerTipHold: '2 consecutive turns',
    footerTipMid: 'for an early victory · Quick Save',
  },
  uk: {
    enemyLabel: 'Противник',
    enemyName: 'Імперія Кронос',
    tacticalMapHeader: 'Тактична карта сектора',
    tanksVs: (a, e) => `${a} союзн. танків проти ${e} імперськ. танків`,
    tacticalMapAlt: (title) => `Тактична карта: ${title}`,
    completedCount: (d, n) => `Виконано: ${d}/${n}`,
    progressExp: (c, n, exp) => `Прогрес: ${c}/${n} · +${exp} досвіду`,
    weatherEffect: 'Ефект:',
    secretsDesc:
      'На карті заховані сховки та секретні розвідпакети (сяйливі золоті/етеритові кристали). Підведіть бійця впритул, щоб забрати тактичний бонус і нагороду.',
    secretsFound: (f, n) => `Знайдено: ${f} із ${n}`,
    footerTipPrefix: 'Підказка: утримуйте базу ворога',
    footerTipHold: '2 ходи поспіль',
    footerTipMid: 'для дострокової перемоги · Швидке збереження',
  },
};

export function WeatherIcon({ weatherId, className = 'w-4 h-4' }: { weatherId: WeatherId; className?: string }) {
  switch (weatherId) {
    case 'rain':
      return <CloudRain className={className} />;
    case 'snow':
      return <Snowflake className={className} />;
    case 'fog':
      return <CloudFog className={className} />;
    case 'night':
      return <Moon className={className} />;
    case 'wind':
      return <Wind className={className} />;
    default:
      return <Sun className={className} />;
  }
}

export function MissionBriefingModal({
  battle,
  isStartOfMission,
  onStart,
}: MissionBriefingModalProps) {
  const { locale, t, tx } = useI18n();
  const copy = MODAL_COPY[locale];
  const discoveredCount = (battle.secrets ?? []).filter((s) => s.discovered).length;
  const totalSecrets = (battle.secrets ?? []).length;
  const localizedTitle = tx(battle.missionTitle);

  return (
    <div className="fixed inset-0 z-50 bg-[#0E0C0A]/88 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-3xl bg-[#1A1511] border-2 border-[#B3863C]/85 text-[#F6EFE0] shadow-2xl overflow-hidden my-auto">
        {/* Top Archival Header with Rival Faction Crests */}
        <div className="bg-[#120F0C] border-b border-[#B3863C]/45 px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <FactionCrest nation="ardenna" size={46} />
            <div>
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-[#DFB86B]">
                <span>
                  {tx(battle.chapterCode)} · {t('briefingModalHeader').toUpperCase()}
                </span>
                {battle.isTankOnly && (
                  <span className="px-1.5 py-0.5 bg-[#1C4A76] border border-[#7BC6FF]/70 text-[#EAF5FF] tracking-[0.14em]">
                    {t('tagTanksOnly').toUpperCase()}
                  </span>
                )}
              </div>
              <h2 className="font-display text-2xl font-bold text-[#FAF2E1] leading-tight">
                {localizedTitle}
              </h2>
              <div className="text-xs text-[#C7B99E] mt-0.5">
                {tx(battle.location)} · <span className="text-[#E6C57D]">{tx(battle.regionLabel)}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="text-right hidden sm:block">
              <div className="text-[10px] uppercase tracking-wider text-[#E07A70] font-bold">
                {copy.enemyLabel}
              </div>
              <div className="text-xs font-semibold text-[#F2E5CF]">{copy.enemyName}</div>
            </div>
            <FactionCrest nation="imperial" size={46} />
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Archival Tactical Map Preview (for Sector 7 Tank Battle & map-based operations) */}
          {battle.tacticalMapImage && (
            <div className="bg-[#120F0C] border border-[#B3863C]/60 p-2.5">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.16em] text-[#E8C272] mb-2">
                <span>{copy.tacticalMapHeader}</span>
                <span className="text-[#9FD4FF] font-mono">
                  {copy.tanksVs(
                    battle.units.filter((u) => u.faction === 'ardenna').length,
                    battle.units.filter((u) => u.faction === 'imperial').length,
                  )}
                </span>
              </div>
              <div className="relative w-full h-44 sm:h-52 overflow-hidden border border-[#B3863C]/45 bg-[#1B1713]">
                <img
                  src={battle.tacticalMapImage}
                  alt={copy.tacticalMapAlt(localizedTitle)}
                  data-testid="briefing-tactical-map-img"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center"
                />
              </div>
            </div>
          )}

          {/* Win & Defeat Conditions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#132234] border border-[#4FA6E8]/45 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#7BC6FF] mb-2">
                <Flag className="w-4 h-4" />
                {t('briefingWinTitle')}
              </div>
              <ul className="space-y-1.5 text-sm text-[#E9F2FA]">
                {battle.winConditions.map((line, i) => (
                  <li key={i} className="flex items-start gap-2 leading-snug">
                    <span className="text-[#7BC6FF] font-bold mt-0.5">▸</span>
                    <span>{tx(line)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-[#2C1414] border border-[#D9534F]/50 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#FF8C84] mb-2">
                <ShieldAlert className="w-4 h-4" />
                {t('briefingLoseTitle')}
              </div>
              <ul className="space-y-1.5 text-sm text-[#FBE9E7]">
                {battle.loseConditions.map((line, i) => (
                  <li key={i} className="flex items-start gap-2 leading-snug">
                    <span className="text-[#FF8C84] font-bold mt-0.5">✕</span>
                    <span>{tx(line)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Side Objectives */}
          <div className="bg-[#221B14] border border-[#B3863C]/45 p-4">
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#E8C272]">
                <Target className="w-4 h-4" />
                {t('briefingSideTitle')}
              </div>
              <span className="text-xs font-mono text-[#D1C3A8]">
                {copy.completedCount(
                  battle.sideObjectives.filter((s) => s.completed).length,
                  battle.sideObjectives.length,
                )}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {battle.sideObjectives.map((obj) => (
                <div
                  key={obj.id}
                  className={`p-3 border ${
                    obj.completed
                      ? 'bg-[#192B20] border-[#5AC982]/60'
                      : 'bg-[#17130F] border-[#B3863C]/30'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-sm text-[#FBF3E2] flex items-center gap-1.5">
                      {obj.completed && <CheckCircle2 className="w-4 h-4 text-[#6CE094] shrink-0" />}
                      <span>{tx(obj.title)}</span>
                    </div>
                    <span className="text-[11px] font-mono text-[#E8C272] shrink-0">
                      +{obj.rewardDct} DCT
                    </span>
                  </div>
                  <p className="text-xs text-[#C6B99F] mt-1 leading-snug">{tx(obj.description)}</p>
                  <div className="text-[11px] font-mono text-[#9CB4CA] mt-1.5">
                    {copy.progressExp(Math.min(obj.progress, obj.targetCount), obj.targetCount, obj.rewardExp)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Rolled Regional Weather + Map Secrets Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#18212B] border border-[#6E9CC7]/45 p-3.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#9ED0FF]">
                <WeatherIcon weatherId={battle.weather.id} className="w-4 h-4" />
                {t('briefingWeatherTitle')}: {tx(battle.weather.name)}
              </div>
              <p className="text-xs text-[#D3E0EC] mt-1.5 leading-snug">
                {tx(battle.weather.description)}
              </p>
              <div className="text-xs font-semibold text-[#F0CC7A] mt-2">
                {copy.weatherEffect} {tx(battle.weather.effectSummary)}
              </div>
            </div>

            <div className="bg-[#231D14] border border-[#D4A64C]/45 p-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#F2CD78]">
                  <Sparkles className="w-4 h-4" />
                  {t('briefingSecretsTitle', { found: discoveredCount, total: totalSecrets })}
                </div>
                <span className="text-xs font-mono font-bold text-[#F8DB8F]">
                  {discoveredCount}/{totalSecrets}
                </span>
              </div>
              <p className="text-xs text-[#D4C7AD] mt-1.5 leading-snug">{copy.secretsDesc}</p>
              <div className="flex items-center gap-1.5 text-[11px] text-[#99D6B0] mt-2">
                <Compass className="w-3.5 h-3.5" />
                <span>{copy.secretsFound(discoveredCount, totalSecrets)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="bg-[#120F0C] border-t border-[#B3863C]/40 px-6 py-4 flex items-center justify-between gap-4">
          <div className="text-xs text-[#B6A98F]">
            {copy.footerTipPrefix} <strong className="text-[#F4D588]">{copy.footerTipHold}</strong>{' '}
            {copy.footerTipMid} <strong className="text-[#F4D588]">F5</strong>
          </div>
          <button
            onClick={onStart}
            className="px-6 py-2.5 bg-[#205188] hover:bg-[#2963A3] border border-[#8AC4F5]/60 text-sm font-bold uppercase tracking-[0.14em] text-[#FAF5E8] cursor-pointer transition-colors shrink-0"
          >
            {isStartOfMission ? t('briefingStartBtn') : t('briefingCloseBtn')}
          </button>
        </div>
      </div>
    </div>
  );
}
