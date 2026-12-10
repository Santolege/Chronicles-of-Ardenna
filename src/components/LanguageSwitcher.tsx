import { Globe } from 'lucide-react';
import { LOCALE_OPTIONS } from '../game/i18n';
import { useI18n } from '../i18n/I18nContext';

interface LanguageSwitcherProps {
  compact?: boolean;
  className?: string;
}

export function LanguageSwitcher({ compact = false, className = '' }: LanguageSwitcherProps) {
  const { locale, setLocale, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t('langSwitchLabel')}
      data-testid="lang-switcher"
      className={`inline-flex items-center bg-[#181C22]/90 border border-[#D4B475]/55 text-[#F2E9D5] shrink-0 ${className}`}
    >
      {!compact && (
        <span className="px-2 text-[#DFB970] flex items-center" aria-hidden="true">
          <Globe className="w-3.5 h-3.5" />
        </span>
      )}
      {LOCALE_OPTIONS.map((opt) => {
        const active = locale === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            data-testid={`lang-switch-${opt.id}`}
            aria-pressed={active}
            title={opt.label}
            onClick={(e) => {
              e.currentTarget.blur();
              setLocale(opt.id);
            }}
            className={`${
              compact ? 'px-2 py-1 text-[10px]' : 'px-2.5 py-1.5 text-xs'
            } font-mono-tabular font-bold tracking-wider transition-colors cursor-pointer ${
              active
                ? 'bg-[#D9B166] text-[#1A140C]'
                : 'text-[#E6DAC0] hover:bg-[#2A241C] hover:text-[#FFF6E0]'
            }`}
          >
            {opt.short}
          </button>
        );
      })}
    </div>
  );
}
