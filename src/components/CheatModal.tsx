import { type FormEvent, useEffect, useState } from 'react';
import {
  Award,
  Coins,
  Crosshair,
  Crown,
  Flame,
  HeartPulse,
  KeyRound,
  Shield,
  Sparkles,
  Terminal,
  Trophy,
  Unlock,
  X,
  Zap,
} from 'lucide-react';
import type { CheatConfig, CheatFlagKey } from '../game/types';
import type { Locale, UiKey } from '../game/i18n';
import { useI18n } from '../i18n/I18nContext';

interface CheatModalProps {
  open: boolean;
  cheats: CheatConfig;
  inBattle: boolean;
  onClose: () => void;
  onSetEnabled: (enabled: boolean) => void;
  onToggleFlag: (flag: CheatFlagKey) => void;
  onEnableAllFlags: () => void;
  onDisableAllFlags: () => void;
  onGrantResources: () => void;
  onUnlockAll: () => void;
  onMaxSquadRank: () => void;
  onBattleRefill: () => void;
  onBattleInstantVictory: () => void;
  onSubmitCode: (rawCode: string) => { ok: boolean; message: string };
}

const PASSIVE_CHEATS: {
  key: CheatFlagKey;
  titleKey: UiKey;
  descKey: UiKey;
  codeHint: string;
  icon: typeof Shield;
}[] = [
  {
    key: 'godMode',
    titleKey: 'cheatGodTitle',
    descKey: 'cheatGodDesc',
    codeHint: 'GODMODE',
    icon: Shield,
  },
  {
    key: 'infiniteAp',
    titleKey: 'cheatInfApTitle',
    descKey: 'cheatInfApDesc',
    codeHint: 'FULLAP',
    icon: Zap,
  },
  {
    key: 'infiniteCp',
    titleKey: 'cheatInfCpTitle',
    descKey: 'cheatInfCpDesc',
    codeHint: 'FULLCP',
    icon: Crown,
  },
  {
    key: 'perfectAccuracy',
    titleKey: 'cheatAccTitle',
    descKey: 'cheatAccDesc',
    codeHint: 'AIMBOT',
    icon: Crosshair,
  },
  {
    key: 'oneHitKill',
    titleKey: 'cheatOhkTitle',
    descKey: 'cheatOhkDesc',
    codeHint: 'ONEHIT',
    icon: Flame,
  },
];

const CHEAT_COPY: Record<
  Locale,
  {
    closeAria: string;
    hideNoticeAria: string;
    modeLabel: string;
    stateOn: string;
    stateOff: string;
    activeCount: (cur: number, total: number) => string;
    btnDisable: string;
    btnEnable: string;
    pillOn: string;
    pillOff: string;
    noticeEnabled: string;
    noticeDisabled: string;
    noticeAllOn: string;
    noticeAllOff: string;
    noticeToggleOn: (name: string) => string;
    noticeToggleOff: (name: string) => string;
    sectionHq: string;
    sectionBattle: string;
    battleOnlyBadge: string;
    actResTitle: string;
    actUnlockTitle: string;
    actUnlockDesc: string;
    actMaxRankDesc: string;
    actRefillTitle: string;
    actRefillDesc: string;
    actVictoryDesc: string;
    codePrefix: string;
    codesLegendPrefix: string;
    codesAllNote: string;
  }
> = {
  ru: {
    closeAria: 'Закрыть консоль читов',
    hideNoticeAria: 'Скрыть уведомление',
    modeLabel: 'Режим читов:',
    stateOn: 'ВКЛЮЧЁН',
    stateOff: 'ВЫКЛЮЧЕН',
    activeCount: (c, n) => `Активно модификаторов: ${c} из ${n}. Все изменения применяются мгновенно.`,
    btnDisable: 'Выключить читы',
    btnEnable: 'Включить читы',
    pillOn: 'ВКЛ',
    pillOff: 'ВЫКЛ',
    noticeEnabled: 'Режим читов включён.',
    noticeDisabled: 'Режим читов выключен — действуют стандартные правила.',
    noticeAllOn: 'Включены все 5 боевых читов (режим Арденны).',
    noticeAllOff: 'Все пассивные читы сброшены.',
    noticeToggleOn: (name) => `Активирован чит «${name}».`,
    noticeToggleOff: (name) => `Отключён чит «${name}».`,
    sectionHq: 'Команды штаба и кампании',
    sectionBattle: 'Команды текущего боя',
    battleOnlyBadge: 'Доступно в миссии',
    actResTitle: 'Пополнить казну и опыт',
    actUnlockTitle: 'Открыть все главы и скины',
    actUnlockDesc: 'Доступ ко всем миссиям, оружию, обвесам и обликам',
    actMaxRankDesc: 'Максимум ранга, 260 AP, 88% точности и все потенциалы',
    actRefillTitle: 'Восстановить отряд (HP / AP / CP)',
    actRefillDesc: 'Полное лечение, снятие ран и пополнение снаряжения',
    actVictoryDesc: 'Завершает текущую операцию победой с начислением наград',
    codePrefix: 'Чит-код:',
    codesLegendPrefix: 'Коды:',
    codesAllNote: '(вкл. все)',
  },
  en: {
    closeAria: 'Close cheat console',
    hideNoticeAria: 'Dismiss notice',
    modeLabel: 'Cheat Mode:',
    stateOn: 'ENABLED',
    stateOff: 'DISABLED',
    activeCount: (c, n) => `Active modifiers: ${c} of ${n}. All changes apply immediately.`,
    btnDisable: 'Disable Cheats',
    btnEnable: 'Enable Cheats',
    pillOn: 'ON',
    pillOff: 'OFF',
    noticeEnabled: 'Cheat mode enabled.',
    noticeDisabled: 'Cheat mode disabled — standard tactical rules active.',
    noticeAllOn: 'All 5 combat cheats activated (Ardenna Mode).',
    noticeAllOff: 'All passive cheats reset.',
    noticeToggleOn: (name) => `Enabled cheat "${name}".`,
    noticeToggleOff: (name) => `Disabled cheat "${name}".`,
    sectionHq: 'HQ & Campaign Commands',
    sectionBattle: 'Active Battle Commands',
    battleOnlyBadge: 'In-mission only',
    actResTitle: 'Replenish Treasury & EXP',
    actUnlockTitle: 'Unlock All Chapters & Skins',
    actUnlockDesc: 'Unlocks every mission, weapon, tank part, and uniform',
    actMaxRankDesc: 'Max Rank 20, 260 AP, 88% accuracy & all potentials',
    actRefillTitle: 'Restore Squad (HP / AP / CP)',
    actRefillDesc: 'Full heal, cure bleeding & refill all ammo and gear',
    actVictoryDesc: 'Completes the current operation with full victory rewards',
    codePrefix: 'Cheat Code:',
    codesLegendPrefix: 'Codes:',
    codesAllNote: '(enable all)',
  },
  uk: {
    closeAria: 'Закрити консоль чітів',
    hideNoticeAria: 'Приховати сповіщення',
    modeLabel: 'Режим чітів:',
    stateOn: 'УВІМКНЕНО',
    stateOff: 'ВИМКНЕНО',
    activeCount: (c, n) => `Активно модифікаторів: ${c} із ${n}. Усі зміни діють миттєво.`,
    btnDisable: 'Вимкнути чіти',
    btnEnable: 'Увімкнути чіти',
    pillOn: 'УВІМК',
    pillOff: 'ВИМК',
    noticeEnabled: 'Режим чітів увімкнено.',
    noticeDisabled: 'Режим чітів вимкнено — діють стандартні правила.',
    noticeAllOn: 'Увімкнено всі 5 бойових чітів (режим Арденни).',
    noticeAllOff: 'Усі пасивні чіти скинуто.',
    noticeToggleOn: (name) => `Активовано чіт «${name}».`,
    noticeToggleOff: (name) => `Вимкнено чіт «${name}».`,
    sectionHq: 'Команди штабу й кампанії',
    sectionBattle: 'Команди поточного бою',
    battleOnlyBadge: 'Доступно в місії',
    actResTitle: 'Поповнити скарбницю та досвід',
    actUnlockTitle: 'Відкрити всі глави та скіни',
    actUnlockDesc: 'Доступ до всіх місій, зброї, обвісів і строїв',
    actMaxRankDesc: 'Максимум рангу, 260 AP, 88% влучності та всі потенціали',
    actRefillTitle: 'Відновити загін (HP / AP / CP)',
    actRefillDesc: 'Повне лікування, зняття ран і поповнення спорядження',
    actVictoryDesc: 'Завершує поточну операцію перемогою з нарахуванням нагород',
    codePrefix: 'Чіт-код:',
    codesLegendPrefix: 'Коди:',
    codesAllNote: '(увімк. все)',
  },
};

export function CheatModal({
  open,
  cheats,
  inBattle,
  onClose,
  onSetEnabled,
  onToggleFlag,
  onEnableAllFlags,
  onDisableAllFlags,
  onGrantResources,
  onUnlockAll,
  onMaxSquadRank,
  onBattleRefill,
  onBattleInstantVictory,
  onSubmitCode,
}: CheatModalProps) {
  const { locale, t } = useI18n();
  const copy = CHEAT_COPY[locale];
  const [codeInput, setCodeInput] = useState('');
  const [statusNotice, setStatusNotice] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const flashNotice = (text: string, tone: 'ok' | 'err' = 'ok') => {
    setStatusNotice({ text, tone });
  };

  const handleCodeSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    const res = onSubmitCode(codeInput);
    flashNotice(res.message, res.ok ? 'ok' : 'err');
    if (res.ok) setCodeInput('');
  };

  const activeCount = PASSIVE_CHEATS.filter((c) => cheats[c.key]).length;

  return (
    <div
      data-testid="cheat-modal"
      role="dialog"
      aria-modal="true"
      aria-label={t('cheatModalTitle')}
      className="fixed inset-0 z-50 bg-[#120F0C]/78 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] bg-[#F4ECD8] text-[#211C17] border-2 border-[#A67930] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="shrink-0 bg-[#1B1713] text-[#F5EEDB] px-5 py-2.5 border-b border-[#B38234]/50 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 border border-[#D4A14A]/65 bg-[#2A2218] flex items-center justify-center shrink-0">
              <Terminal className="w-4 h-4 text-[#E5BC68]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold tracking-wide text-[#F6EED9] leading-tight">
                {t('cheatModalTitle')}
              </h2>
              <p className="text-[11px] text-[#B8A88C]">{t('cheatModalSubtitle')}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeAria}
            className="w-8 h-8 flex items-center justify-center border border-[#D4A14A]/45 text-[#E8DCC3] hover:bg-[#2F261C] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {/* Master Toggle Banner */}
          <div
            className={`px-4 py-3 border-2 flex flex-wrap items-center justify-between gap-3 ${
              cheats.enabled
                ? 'bg-[#211B13] text-[#F5ECD7] border-[#D4A14A]'
                : 'bg-[#EBE0C6] text-[#211C17] border-[#B8A278]'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Sparkles
                  className={`w-4 h-4 ${cheats.enabled ? 'text-[#E7BF68]' : 'text-[#7C6746]'}`}
                />
                <span className="font-display text-sm font-bold">
                  {copy.modeLabel} {cheats.enabled ? copy.stateOn : copy.stateOff}
                </span>
              </div>
              <p
                className={`text-[11px] mt-0.5 ${
                  cheats.enabled ? 'text-[#CFC2A8]' : 'text-[#5A4C3A]'
                }`}
              >
                {cheats.enabled
                  ? copy.activeCount(activeCount, PASSIVE_CHEATS.length)
                  : t('cheatMasterDesc')}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={cheats.enabled}
                data-testid="cheat-master-toggle"
                onClick={() => {
                  onSetEnabled(!cheats.enabled);
                  flashNotice(!cheats.enabled ? copy.noticeEnabled : copy.noticeDisabled);
                }}
                className={`px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider border cursor-pointer ${
                  cheats.enabled
                    ? 'bg-[#D4A14A] text-[#1A140C] border-[#F0CE86] hover:bg-[#E1B25D]'
                    : 'bg-[#1D1914] text-[#F2E9D5] border-[#7E6338] hover:bg-[#2C251D]'
                }`}
              >
                {cheats.enabled ? copy.btnDisable : copy.btnEnable}
              </button>
              <button
                type="button"
                data-testid="cheat-enable-all-btn"
                onClick={() => {
                  onEnableAllFlags();
                  flashNotice(copy.noticeAllOn);
                }}
                className="px-3 py-1.5 text-xs font-semibold border border-[#B38234]/70 bg-[#2E2417] text-[#F1D084] hover:bg-[#3C2F1E] cursor-pointer"
              >
                {t('cheatBtnAllOn')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDisableAllFlags();
                  flashNotice(copy.noticeAllOff);
                }}
                className={`px-3 py-1.5 text-xs font-medium border cursor-pointer ${
                  cheats.enabled
                    ? 'border-[#7D6C53] text-[#DDD0B6] hover:bg-[#2F271D]'
                    : 'border-[#9B8766] text-[#4E4132] hover:bg-[#DFD2B4]'
                }`}
              >
                {t('cheatBtnAllOff')}
              </button>
            </div>
          </div>

          {statusNotice && (
            <div
              role="status"
              data-testid="cheat-status-notice"
              className={`px-3 py-1.5 text-xs font-medium border flex items-center justify-between ${
                statusNotice.tone === 'ok'
                  ? 'bg-[#1F3A2B] text-[#E6F7EB] border-[#4E966C]'
                  : 'bg-[#4C1D1B] text-[#FCE4E2] border-[#B64842]'
              }`}
            >
              <span>{statusNotice.text}</span>
              <button
                type="button"
                onClick={() => setStatusNotice(null)}
                className="ml-3 opacity-80 hover:opacity-100 cursor-pointer"
                aria-label={copy.hideNoticeAria}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Passive Tactical Switches */}
          <section aria-label={t('cheatSectionCombat')}>
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#5A462B] mb-2">
              {t('cheatSectionCombat')}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {PASSIVE_CHEATS.map((item) => {
                const Icon = item.icon;
                const isOn = cheats.enabled && cheats[item.key];
                const isChecked = cheats[item.key];
                const itemTitle = t(item.titleKey);
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="switch"
                    aria-checked={isChecked}
                    data-testid={`cheat-toggle-${item.key}`}
                    onClick={() => {
                      onToggleFlag(item.key);
                      flashNotice(
                        !isChecked ? copy.noticeToggleOn(itemTitle) : copy.noticeToggleOff(itemTitle),
                      );
                    }}
                    className={`text-left px-3 py-2 border flex items-start justify-between gap-2.5 cursor-pointer ${
                      isOn
                        ? 'bg-[#221C14] text-[#F5EDD9] border-[#D4A14A] shadow-sm'
                        : isChecked
                          ? 'bg-[#EAE0C8] text-[#2B231A] border-[#B38234]/75'
                          : 'bg-[#F9F3E4] text-[#211C17] border-[#C8B794] hover:border-[#9E7838]'
                    }`}
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <Icon
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          isOn ? 'text-[#E7BC66]' : 'text-[#866432]'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold leading-snug flex items-center gap-2">
                          <span>{itemTitle}</span>
                          <span
                            className={`text-[10px] font-mono-tabular ${
                              isOn ? 'text-[#BFA87E]' : 'text-[#857255]'
                            }`}
                          >
                            {item.codeHint}
                          </span>
                        </div>
                        <p
                          className={`text-[11px] leading-tight mt-0.5 ${
                            isOn ? 'text-[#CFC3AC]' : 'text-[#5C4E3C]'
                          }`}
                        >
                          {t(item.descKey)}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                        isOn
                          ? 'bg-[#D4A14A] text-[#1A140C] border-[#F0CE86]'
                          : isChecked
                            ? 'bg-[#C9B38A] text-[#352A1B] border-[#9E8458]'
                            : 'bg-[#E6DBC3] text-[#6B5B45] border-[#BDA985]'
                      }`}
                    >
                      {isChecked ? copy.pillOn : copy.pillOff}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Instant Actions: Campaign & Battle */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Campaign Actions */}
            <section className="p-3 bg-[#EFE5CE] border border-[#C1AE87] space-y-2">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#5A462B]">
                {copy.sectionHq}
              </h3>
              <button
                type="button"
                data-testid="cheat-action-resources"
                onClick={() => {
                  onGrantResources();
                  flashNotice(t('bannerCheatResources'));
                }}
                className="w-full px-3 py-1.5 text-left text-xs font-semibold bg-[#FBF6E9] hover:bg-[#FFF9ED] border border-[#B8985A] flex items-center gap-2.5 cursor-pointer"
              >
                <Coins className="w-4 h-4 text-[#B67E23] shrink-0" />
                <div>
                  <div>{copy.actResTitle}</div>
                  <div className="text-[11px] font-normal text-[#65553E]">
                    {t('cheatActResources')}
                  </div>
                </div>
              </button>

              <button
                type="button"
                data-testid="cheat-action-unlock-all"
                onClick={() => {
                  onUnlockAll();
                  flashNotice(t('bannerCheatUnlockAll'));
                }}
                className="w-full px-3 py-1.5 text-left text-xs font-semibold bg-[#FBF6E9] hover:bg-[#FFF9ED] border border-[#B8985A] flex items-center gap-2.5 cursor-pointer"
              >
                <Unlock className="w-4 h-4 text-[#1E5C8B] shrink-0" />
                <div>
                  <div>{copy.actUnlockTitle}</div>
                  <div className="text-[11px] font-normal text-[#65553E]">{copy.actUnlockDesc}</div>
                </div>
              </button>

              <button
                type="button"
                data-testid="cheat-action-max-rank"
                onClick={() => {
                  onMaxSquadRank();
                  flashNotice(t('bannerCheatMaxRank'));
                }}
                className="w-full px-3 py-1.5 text-left text-xs font-semibold bg-[#FBF6E9] hover:bg-[#FFF9ED] border border-[#B8985A] flex items-center gap-2.5 cursor-pointer"
              >
                <Award className="w-4 h-4 text-[#994C27] shrink-0" />
                <div>
                  <div>{t('cheatActMaxRank')}</div>
                  <div className="text-[11px] font-normal text-[#65553E]">
                    {copy.actMaxRankDesc}
                  </div>
                </div>
              </button>
            </section>

            {/* Active Battle Actions */}
            <section className="p-3 bg-[#EFE5CE] border border-[#C1AE87] space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#5A462B]">
                  {copy.sectionBattle}
                </h3>
                {!inBattle && (
                  <span className="text-[10px] font-semibold text-[#8A7454]">
                    {copy.battleOnlyBadge}
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={!inBattle}
                data-testid="cheat-action-refill"
                onClick={() => {
                  onBattleRefill();
                  flashNotice(t('bannerCheatRefill'));
                }}
                className={`w-full px-3 py-1.5 text-left text-xs font-semibold border flex items-center gap-2.5 ${
                  inBattle
                    ? 'bg-[#FBF6E9] hover:bg-[#FFF9ED] border-[#588D68] cursor-pointer'
                    : 'bg-[#E5DAC2] border-[#C8BBA0] text-[#8E7F69] cursor-not-allowed'
                }`}
              >
                <HeartPulse
                  className={`w-4 h-4 shrink-0 ${inBattle ? 'text-[#2E7D4B]' : 'text-[#9B8C75]'}`}
                />
                <div>
                  <div>{copy.actRefillTitle}</div>
                  <div className="text-[11px] font-normal opacity-80">{copy.actRefillDesc}</div>
                </div>
              </button>

              <button
                type="button"
                disabled={!inBattle}
                data-testid="cheat-action-victory"
                onClick={() => {
                  onBattleInstantVictory();
                  onClose();
                }}
                className={`w-full px-3 py-1.5 text-left text-xs font-semibold border flex items-center gap-2.5 ${
                  inBattle
                    ? 'bg-[#211B13] hover:bg-[#2F261A] text-[#F5E7C4] border-[#D4A14A] cursor-pointer'
                    : 'bg-[#E5DAC2] border-[#C8BBA0] text-[#8E7F69] cursor-not-allowed'
                }`}
              >
                <Trophy
                  className={`w-4 h-4 shrink-0 ${inBattle ? 'text-[#E7BC66]' : 'text-[#9B8C75]'}`}
                />
                <div>
                  <div>{t('cheatActVictory')}</div>
                  <div className="text-[11px] font-normal opacity-80">{copy.actVictoryDesc}</div>
                </div>
              </button>
            </section>
          </div>

          {/* Classic Cheat Code Terminal Input */}
          <section className="px-3.5 py-2.5 bg-[#1B1713] text-[#F3EBD8] border border-[#B38234]/60">
            <form onSubmit={handleCodeSubmit} className="flex flex-wrap items-center gap-2.5">
              <label
                htmlFor="cheat-code-input"
                className="flex items-center gap-1.5 text-xs font-semibold text-[#DFB86C] shrink-0"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{copy.codePrefix}</span>
              </label>
              <input
                id="cheat-code-input"
                data-testid="cheat-code-input"
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder={t('cheatCodePlaceholder')}
                className="flex-1 min-w-[200px] bg-[#120F0C] border border-[#8E6B32] px-3 py-1.5 text-xs font-mono-tabular text-[#F6EEDB] placeholder:text-[#7E705B] focus:outline-none focus:border-[#E4BA66]"
              />
              <button
                type="submit"
                data-testid="cheat-code-submit"
                className="px-4 py-1.5 bg-[#D4A14A] hover:bg-[#E2B25F] text-[#1A140C] text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                {t('cheatCodeApply')}
              </button>
            </form>
            <p className="text-[10px] text-[#9E8F76] mt-1.5">
              {copy.codesLegendPrefix}{' '}
              <span className="font-mono-tabular text-[#D8C7A8]">ARDENNA</span> {copy.codesAllNote},{' '}
              <span className="font-mono-tabular text-[#D8C7A8]">GODMODE</span>,{' '}
              <span className="font-mono-tabular text-[#D8C7A8]">FULLAP</span>,{' '}
              <span className="font-mono-tabular text-[#D8C7A8]">FULLCP</span>,{' '}
              <span className="font-mono-tabular text-[#D8C7A8]">AIMBOT</span>,{' '}
              <span className="font-mono-tabular text-[#D8C7A8]">ONEHIT</span>,{' '}
              <span className="font-mono-tabular text-[#D8C7A8]">GOLD</span>,{' '}
              <span className="font-mono-tabular text-[#D8C7A8]">MAXRANK</span>,{' '}
              <span className="font-mono-tabular text-[#D8C7A8]">UNLOCKALL</span>,{' '}
              <span className="font-mono-tabular text-[#D8C7A8]">REFILL</span>,{' '}
              <span className="font-mono-tabular text-[#D8C7A8]">VICTORY</span>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
