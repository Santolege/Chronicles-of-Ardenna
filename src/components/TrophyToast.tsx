import { AnimatePresence, motion } from 'motion/react';
import { Award, X } from 'lucide-react';
import type { TrophySpec, TrophyTier } from '../game/types';
import type { Locale } from '../game/i18n';
import { useI18n } from '../i18n/I18nContext';

interface TrophyToastProps {
  trophies: TrophySpec[];
  onDismiss: (id: TrophySpec['id']) => void;
}

const TIER_LABELS: Record<Locale, Record<TrophyTier, string>> = {
  ru: {
    bronze: 'БРОНЗОВЫЙ ТРОФЕЙ',
    silver: 'СЕРЕБРЯНЫЙ ТРОФЕЙ',
    gold: 'ЗОЛОТОЙ ТРОФЕЙ',
    aether: 'ЭТЕРИТОВЫЙ ТРОФЕЙ',
  },
  en: {
    bronze: 'BRONZE TROPHY',
    silver: 'SILVER TROPHY',
    gold: 'GOLD TROPHY',
    aether: 'AETHERITE TROPHY',
  },
  uk: {
    bronze: 'БРОНЗОВИЙ ТРОФЕЙ',
    silver: 'СРІБНИЙ ТРОФЕЙ',
    gold: 'ЗОЛОТИЙ ТРОФЕЙ',
    aether: 'ЕТЕРИТОВИЙ ТРОФЕЙ',
  },
};

const TIER_STYLES: Record<
  TrophyTier,
  {
    border: string;
    accent: string;
    medalBg: string;
    medalRing: string;
    glow: string;
  }
> = {
  bronze: {
    border: 'border-[#B87643]',
    accent: 'text-[#E3A674]',
    medalBg: 'bg-[#422818]',
    medalRing: 'border-[#C9844E]',
    glow: 'shadow-[0_12px_32px_rgba(184,118,67,0.34)]',
  },
  silver: {
    border: 'border-[#A7B8C9]',
    accent: 'text-[#D6E4F2]',
    medalBg: 'bg-[#212E3B]',
    medalRing: 'border-[#C4D4E5]',
    glow: 'shadow-[0_12px_32px_rgba(167,184,201,0.34)]',
  },
  gold: {
    border: 'border-[#DFB353]',
    accent: 'text-[#F8D882]',
    medalBg: 'bg-[#3D2E14]',
    medalRing: 'border-[#F0C869]',
    glow: 'shadow-[0_14px_36px_rgba(223,179,83,0.42)]',
  },
  aether: {
    border: 'border-[#48C6EB]',
    accent: 'text-[#8EE6FF]',
    medalBg: 'bg-[#103042]',
    medalRing: 'border-[#6CE0FF]',
    glow: 'shadow-[0_14px_38px_rgba(72,198,235,0.45)]',
  },
};

export function TrophyToast({ trophies, onDismiss }: TrophyToastProps) {
  const { locale, t, tx } = useI18n();
  const expSuffix = locale === 'en' ? 'EXP' : locale === 'uk' ? 'ДОСВІДУ' : 'ОПЫТА';

  return (
    <div className="fixed top-16 right-4 z-[90] flex flex-col gap-3 pointer-events-none max-w-sm w-full">
      <AnimatePresence>
        {trophies.map((trophy) => {
          const style = TIER_STYLES[trophy.tier];
          const tierLabel = TIER_LABELS[locale][trophy.tier];
          return (
            <motion.div
              key={trophy.id}
              initial={{ opacity: 0, x: 80, scale: 0.92 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 90, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              className={`pointer-events-auto relative overflow-hidden bg-[#191410] border-2 ${style.border} ${style.glow} p-3.5 text-[#F6EFE0]`}
            >
              {/* Metallic sheen bar */}
              <motion.div
                initial={{ x: '-120%' }}
                animate={{ x: '240%' }}
                transition={{ duration: 1.15, ease: 'easeOut' }}
                className="pointer-events-none absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/20 to-transparent -skew-x-12"
              />

              <div className="flex items-start gap-3">
                {/* Heraldic Medal */}
                <div
                  className={`shrink-0 w-12 h-12 flex items-center justify-center border-2 ${style.medalBg} ${style.medalRing}`}
                >
                  <Award className={`w-6 h-6 ${style.accent}`} />
                </div>

                <div className="flex-1 min-w-0 pr-5">
                  <div className={`text-[10px] font-bold uppercase tracking-[0.18em] ${style.accent}`}>
                    {tierLabel}
                  </div>
                  <div className="font-display text-base font-bold text-[#FBF4E4] leading-tight mt-0.5">
                    {tx(trophy.title)}
                  </div>
                  <div className="text-xs text-[#CFC3AB] mt-1 leading-snug">
                    {tx(trophy.description)}
                  </div>
                  <div className="flex items-center gap-3 mt-2 text-[11px] font-mono font-bold">
                    <span className="text-[#F0C86B]">+{trophy.rewardDct} DCT</span>
                    <span className="text-[#78D0FF]">
                      +{trophy.rewardExp} {expSuffix}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => onDismiss(trophy.id)}
                  className="absolute top-2.5 right-2.5 p-1 text-[#A89B84] hover:text-[#F6EFE0] cursor-pointer"
                  aria-label={t('trophyToastDismiss')}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
