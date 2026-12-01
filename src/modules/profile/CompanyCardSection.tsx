import type { CompanyCardDetails } from './company-card';
import { CompanyCardForm } from './CompanyCardForm';
import { CompanyCardPreview } from './CompanyCardPreview';

export function CompanyCardSection({
  details,
  canManage,
}: {
  details: CompanyCardDetails;
  canManage: boolean;
}) {
  return (
    <section
      aria-label="Карточка предприятия"
      className="grid min-w-0 gap-5 xl:grid-cols-[1.15fr_0.85fr]"
    >
      {canManage && <CompanyCardForm details={details} />}
      <CompanyCardPreview details={details} canDownload={canManage} />
    </section>
  );
}
