'use client';

import { FiCopy, FiDownload } from 'react-icons/fi';

import { useToast } from '@/shared/providers/ToastProvider';
import { Button, Card } from '@/shared/ui';

import { companyCardClipboardText, companyCardRows, type CompanyCardDetails } from './company-card';

export function CompanyCardPreview({
  details,
  canDownload,
}: {
  details: CompanyCardDetails;
  canDownload: boolean;
}) {
  const { showToast } = useToast();
  const rows = companyCardRows(details);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(companyCardClipboardText(details));
      showToast({ tone: 'success', title: 'Реквизиты скопированы' });
    } catch {
      showToast({
        tone: 'danger',
        title: 'Не удалось скопировать',
        description: 'Скопируйте реквизиты вручную.',
      });
    }
  };

  return (
    <Card className="min-w-0 self-start p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-bold tracking-[0.12em] text-[var(--color-primary)] uppercase">
            Предпросмотр
          </p>
          <h2 className="mt-1 text-lg font-bold text-[var(--color-text)]">Карточка предприятия</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={copy}
            leadingIcon={<FiCopy />}
          >
            Копировать реквизиты
          </Button>
          {canDownload && (
            <a
              href="/profile/company-card.docx"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-sm)] border border-[var(--color-primary)] px-3 text-sm font-semibold text-[var(--color-primary)] transition-colors hover:bg-[var(--color-primary-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"
            >
              <FiDownload aria-hidden />
              Скачать карточку
            </a>
          )}
        </div>
      </div>

      <dl className="mt-5 divide-y divide-[var(--color-border)] overflow-hidden rounded-xl border border-[var(--color-border)]">
        {rows.map((row) => (
          <div
            key={row.label}
            className="grid gap-1 px-3 py-3 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] sm:gap-4 sm:px-4"
          >
            <dt className="text-xs font-medium text-[var(--color-text-secondary)] sm:text-sm">
              {row.label}
            </dt>
            <dd className="text-sm font-semibold [overflow-wrap:anywhere] text-[var(--color-text)] sm:text-right">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
