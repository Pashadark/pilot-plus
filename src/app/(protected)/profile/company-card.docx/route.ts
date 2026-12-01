import { prisma } from '@/database/prisma/client';
import { buildCompanyCardDocx } from '@/modules/profile/company-card-docx';
import type { CompanyCardDetails } from '@/modules/profile/company-card';
import { getAuthenticatedSession } from '@/services/auth/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) return new Response('Доступ запрещён.', { status: 403 });

  const membership = await prisma.companyMember.findFirst({
    where: { userId: session.user.id },
    orderBy: { createdAt: 'asc' },
    select: {
      role: true,
      company: {
        select: {
          name: true,
          legalName: true,
          entrepreneurName: true,
          inn: true,
          kpp: true,
          ogrn: true,
          ogrnip: true,
          registrationDate: true,
          registrationAuthority: true,
          okved: true,
          legalAddress: true,
          actualAddress: true,
          bankName: true,
          settlementAccount: true,
          bik: true,
          correspondentAccount: true,
          phone: true,
          email: true,
          edoParticipantId: true,
        },
      },
    },
  });

  if (!membership || (session.user.role !== 'SUPER_ADMIN' && membership.role !== 'COMPANY_ADMIN')) {
    return new Response('Доступ запрещён.', { status: 403 });
  }

  const company = membership.company;
  const details: CompanyCardDetails = {
    name: company.name,
    legalName: company.legalName ?? '',
    entrepreneurName: company.entrepreneurName ?? '',
    inn: company.inn ?? '',
    kpp: company.kpp ?? '',
    ogrn: company.ogrn ?? '',
    ogrnip: company.ogrnip ?? '',
    registrationDate: company.registrationDate?.toISOString().slice(0, 10) ?? '',
    registrationAuthority: company.registrationAuthority ?? '',
    okved: company.okved ?? '',
    legalAddress: company.legalAddress ?? '',
    actualAddress: company.actualAddress ?? '',
    bankName: company.bankName ?? '',
    settlementAccount: company.settlementAccount ?? '',
    bik: company.bik ?? '',
    correspondentAccount: company.correspondentAccount ?? '',
    phone: company.phone ?? '',
    email: company.email ?? '',
    edoParticipantId: company.edoParticipantId ?? '',
  };
  const bytes = await buildCompanyCardDocx(details);
  const body = new Uint8Array(bytes).buffer;

  return new Response(body, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': 'attachment; filename="company-card.docx"',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
