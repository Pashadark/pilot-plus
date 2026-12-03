import { PageHeader } from '@/shared/ui';

import type { LeadItem } from '../types';
import { LeadCreateButton } from './LeadCreateButton';
import { LeadsBoard } from './LeadsBoard';

export function LeadsPage({
  leads,
  companies,
}: {
  leads: readonly LeadItem[];
  companies: readonly { id: string; name: string }[];
}) {
  return (
    <main className="grid min-w-0 gap-5 p-4 sm:p-6">
      <PageHeader
        title="Заявки"
        description="Доска по этапам · Время московское"
        actions={<LeadCreateButton companies={companies} />}
      />
      <LeadsBoard leads={leads} />
    </main>
  );
}
