import Image from 'next/image';
import { FiActivity, FiCalendar, FiDatabase, FiFileText, FiMap, FiTool } from 'react-icons/fi';
import { SiTelegram } from 'react-icons/si';

import type { CompanyModuleIcon, CompanyModuleKey } from '../types';

type IconPresentation = {
  icon: typeof FiActivity;
  surface: string;
  foreground: string;
};

const internalIcons = {
  GEOFENCES: {
    icon: FiMap,
    surface: 'bg-[#e7f2ff] dark:bg-[#17324c]',
    foreground: 'text-[#0067ff]',
  },
  DRIVING_SAFETY: {
    icon: FiActivity,
    surface: 'bg-[#fff0e4] dark:bg-[#432d1d]',
    foreground: 'text-[#f97316]',
  },
  SERVICE_AND_IMPOUND: {
    icon: FiTool,
    surface: 'bg-[#f3edff] dark:bg-[#322547]',
    foreground: 'text-[#8b5cf6]',
  },
  RETURNS_AND_PAYMENTS: {
    icon: FiCalendar,
    surface: 'bg-[#e7f8ee] dark:bg-[#19372a]',
    foreground: 'text-[#22a85a]',
  },
  FINES: {
    icon: FiFileText,
    surface: 'bg-[#ffeaea] dark:bg-[#45272c]',
    foreground: 'text-[#ef4444]',
  },
  BACKUPS: {
    icon: FiDatabase,
    surface: 'bg-[#edf0f4] dark:bg-[#343438]',
    foreground: 'text-[#657080] dark:text-[#d4d4da]',
  },
} satisfies Partial<Record<CompanyModuleKey, IconPresentation>>;

function AvitoMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-10" aria-hidden="true">
      <circle cx="13" cy="13" r="9" fill="#ff4053" />
      <circle cx="35" cy="16" r="12" fill="#00aaff" />
      <circle cx="14" cy="35" r="12" fill="#97cf26" />
      <circle cx="36" cy="37" r="8" fill="#a169f7" />
    </svg>
  );
}

export function CompanyModuleIconView({
  moduleKey,
  icon,
  title,
}: {
  moduleKey: CompanyModuleKey;
  icon: CompanyModuleIcon;
  title: string;
}) {
  if (moduleKey === 'AVITO') {
    return (
      <span
        role="img"
        aria-label={title}
        data-testid="company-module-icon"
        className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-white shadow-[inset_0_0_0_1px_rgba(17,24,39,0.08)]"
      >
        <AvitoMark />
      </span>
    );
  }

  if (moduleKey === 'STAFF_BOT' || moduleKey === 'CLIENT_BOT') {
    return (
      <span
        role="img"
        aria-label={title}
        data-testid="company-module-icon"
        className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-[#229ed9] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.2)]"
      >
        <SiTelegram className="size-7" aria-hidden="true" />
      </span>
    );
  }

  if (moduleKey === 'GLONASSSOFT') {
    return (
      <span
        role="img"
        aria-label={title}
        data-testid="company-module-icon"
        className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-white shadow-[inset_0_0_0_1px_rgba(17,24,39,0.08)]"
      >
        <Image
          src="/integrations/glonasssoft.svg"
          alt=""
          width={30}
          height={28}
          aria-hidden="true"
        />
      </span>
    );
  }

  if (moduleKey === 'ONE_C') {
    return (
      <span
        role="img"
        aria-label={title}
        data-testid="company-module-icon"
        className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-[14px] bg-[#ffdd00] shadow-[inset_0_0_0_1px_rgba(17,24,39,0.08)]"
      >
        <Image
          src="/integrations/1c-logo.png"
          alt=""
          width={40}
          height={27}
          className="h-auto w-10"
          aria-hidden="true"
        />
      </span>
    );
  }

  if (moduleKey === 'DIADOC') {
    return (
      <span
        role="img"
        aria-label={title}
        data-testid="company-module-icon"
        className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-white shadow-[inset_0_0_0_1px_rgba(17,24,39,0.08)]"
      >
        <Image
          src="/integrations/diadoc-symbol-24.svg"
          alt=""
          width={32}
          height={32}
          className="size-8"
          aria-hidden="true"
        />
      </span>
    );
  }

  const fallback = internalIcons[moduleKey] ?? {
    icon: FiActivity,
    surface: 'bg-[var(--color-primary-soft)]',
    foreground: 'text-[var(--color-primary)]',
  };
  const Icon = fallback.icon;

  return (
    <span
      role="img"
      aria-label={title}
      data-testid="company-module-icon"
      data-icon={icon}
      className={`grid size-12 shrink-0 place-items-center rounded-[14px] ${fallback.surface} ${fallback.foreground}`}
    >
      <Icon className="size-6" aria-hidden="true" />
    </span>
  );
}
