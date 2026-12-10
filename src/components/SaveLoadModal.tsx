import { BookmarkCheck, FolderOpen, Save, Trash2, X, Zap } from 'lucide-react';
import { MISSIONS } from '../game/data';
import { formatSaveTimestamp, getSlotDisplayName, SAVE_SLOT_IDS } from '../game/saves';
import type { GameSaveSlot, SaveSlotId } from '../game/types';
import { useI18n } from '../i18n/I18nContext';

interface SaveLoadModalProps {
  slots: Record<SaveSlotId, GameSaveSlot | null>;
  canSave: boolean;
  contextLabel: string;
  onSaveSlot: (slotId: SaveSlotId) => void;
  onLoadSlot: (slotId: SaveSlotId) => void;
  onDeleteSlot: (slotId: SaveSlotId) => void;
  onClose: () => void;
}

export function SaveLoadModal({
  slots,
  canSave,
  contextLabel,
  onSaveSlot,
  onLoadSlot,
  onDeleteSlot,
  onClose,
}: SaveLoadModalProps) {
  const { locale, t, tx } = useI18n();
  const weatherPrefix = locale === 'en' ? 'Weather:' : 'Погода:';
  const battlePrefix = locale === 'en' ? 'Battle' : locale === 'uk' ? 'Бій' : 'Бой';
  const hubPrefix =
    locale === 'en'
      ? 'HQ · Chapters cleared:'
      : locale === 'uk'
        ? 'Штаб · Глав пройдено:'
        : 'Штаб · Глав пройдено:';
  const closeAria =
    locale === 'en'
      ? 'Close saves window'
      : locale === 'uk'
        ? 'Закрити вікно збережень'
        : 'Закрыть окно сохранений';

  return (
    <div className="fixed inset-0 z-[80] bg-[#0D0B09]/88 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-[#1A1511] border-2 border-[#B3863C]/85 text-[#F6EFE0] shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="bg-[#120F0C] border-b border-[#B3863C]/45 px-5 py-4 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#DFB86B]">
              {t('saveModalSubtitle').toUpperCase()}
            </div>
            <h2 className="font-display text-2xl font-bold text-[#FAF2E1]">
              {t('saveModalTitle')}
            </h2>
            <p className="text-xs text-[#C7B99E] mt-0.5">
              {t('saveCurrentContext')} <span className="text-[#F0CF82]">{tx(contextLabel)}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 border border-[#B3863C]/40 text-[#D8CBB3] hover:text-white hover:bg-[#2A221A] cursor-pointer"
            aria-label={closeAria}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Slots Ledger */}
        <div className="p-5 space-y-2.5 max-h-[68vh] overflow-y-auto">
          {SAVE_SLOT_IDS.map((slotId) => {
            const slot = slots[slotId];
            const isQuick = slotId === 'quick';
            const slotDisplayName = tx(getSlotDisplayName(slotId));
            return (
              <div
                key={slotId}
                className={`p-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isQuick
                    ? 'bg-[#18222F] border-[#5BA6E6]/65'
                    : slot
                      ? 'bg-[#211B15] border-[#B3863C]/50'
                      : 'bg-[#15110E] border-[#B3863C]/25'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    {isQuick ? (
                      <Zap className="w-4 h-4 text-[#7BC6FF] shrink-0" />
                    ) : (
                      <BookmarkCheck className="w-4 h-4 text-[#DFB86B] shrink-0" />
                    )}
                    <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#F2D388] whitespace-nowrap">
                      {slotDisplayName}
                    </span>
                    {slot && (
                      <span className="text-[11px] font-mono text-[#A89B84] whitespace-nowrap shrink-0">
                        {tx(formatSaveTimestamp(slot.savedAt))}
                      </span>
                    )}
                  </div>

                  {slot ? (
                    <div className="mt-1">
                      <div className="text-sm font-semibold text-[#FAF3E4] truncate">
                        {tx(slot.label)}
                      </div>
                      <div className="text-xs text-[#C7B99E] mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                        <span>
                          {slot.screen === 'playing' && slot.meta.turn !== undefined
                            ? `${battlePrefix} · ${t('saveTurnMeta', { turn: slot.meta.turn })}`
                            : `${hubPrefix} ${slot.meta.completedCount}/${MISSIONS.length}`}
                        </span>
                        {slot.meta.weatherName && (
                          <span className="text-[#8BC7F7]">
                            {weatherPrefix} {tx(slot.meta.weatherName)}
                          </span>
                        )}
                        <span className="text-[#E6C270]">
                          {t('saveTrophiesMeta', { count: slot.meta.trophiesCount })}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs italic text-[#8D816C] mt-1">{t('saveEmptySlot')}</div>
                  )}
                </div>

                {/* Slot Actions */}
                <div className="flex items-center gap-2 shrink-0">
                  {canSave && (
                    <button
                      onClick={() => onSaveSlot(slotId)}
                      className="px-3 py-1.5 bg-[#205188] hover:bg-[#2A64A6] border border-[#84C1F5]/55 text-xs font-bold uppercase tracking-wider text-[#FAF4E8] flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {t('saveBtnSave')}
                    </button>
                  )}

                  <button
                    disabled={!slot}
                    onClick={() => onLoadSlot(slotId)}
                    className={`px-3 py-1.5 border text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                      slot
                        ? 'bg-[#2C241A] hover:bg-[#3B3022] border-[#DFB86B]/65 text-[#F6E8CA] cursor-pointer'
                        : 'bg-[#171310] border-[#544A3D]/30 text-[#665C4E] cursor-not-allowed'
                    }`}
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    {t('saveBtnLoad')}
                  </button>

                  {slot && (
                    <button
                      onClick={() => onDeleteSlot(slotId)}
                      className="p-1.5 bg-[#2E1616] hover:bg-[#471D1D] border border-[#D9534F]/50 text-[#F59A94] cursor-pointer"
                      title={t('saveBtnDelete')}
                      aria-label={`${t('saveBtnDelete')} ${slotDisplayName}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="bg-[#120F0C] border-t border-[#B3863C]/40 px-5 py-3 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-[#2A221A] hover:bg-[#3A2F24] border border-[#B3863C]/60 text-xs font-bold uppercase tracking-widest text-[#F5ECD9] cursor-pointer"
          >
            {t('saveModalClose')}
          </button>
        </div>
      </div>
    </div>
  );
}
