'use server';

import { revalidatePath } from 'next/cache';

import { prisma } from '@/database/prisma/client';
import { getAuthenticatedSession } from '@/services/auth/session';

import {
  parseCompanyCardInput,
  type CompanyCardActionState,
  type CompanyCardDetails,
} from './company-card';

const SESSION_ERROR: CompanyCardActionState = {
  status: 'error',
  message: 'Сессия истекла. Войдите снова.',
};

export async function updateCompanyCardAction(
  _previousState: CompanyCardActionState,
  formData: FormData,
): Promise<CompanyCardActionState> {
  const parsed = parseCompanyCardInput(formData);
  if (!parsed.ok) return parsed.state;

  const session = await getAuthenticatedSession();
  if (!session) return SESSION_ERROR;

  const membership = await prisma.companyMember.findFirst({
    where: { userId: session.user.id },
    orderBy: { createdAt: 'asc' },
    select: { companyId: true, role: true },
  });
  if (!membership) return SESSION_ERROR;

  const canManage =
    session.user.role === 'SUPER_ADMIN' || membership.role === 'COMPANY_ADMIN';
  if (!canManage) {
    return { status: 'error', message: 'Недостаточно прав для изменения реквизитов.' };
  }

  try {
    const data = parsed.data;
    const changedFields = Object.keys(data) as Array<keyof CompanyCardDetails>;
    await prisma.$transaction(async (transaction) => {
      const updated = await transaction.company.updateMany({
        where: {
          id: membership.companyId,
          members: { some: { userId: session.user.id } },
        },
        data: {
          name: data.name,
          legalName: data.legalName || null,
          entrepreneurName: data.entrepreneurName || null,
          inn: data.inn || null,
          kpp: data.kpp || null,
          ogrn: data.ogrn || null,
          ogrnip: data.ogrnip || null,
          registrationDate: data.registrationDate
            ? new Date(`${data.registrationDate}T00:00:00.000Z`)
            : null,
          registrationAuthority: data.registrationAuthority || null,
          okved: data.okved || null,
          legalAddress: data.legalAddress || null,
          actualAddress: data.actualAddress || null,
          bankName: data.bankName || null,
          settlementAccount: data.settlementAccount || null,
          bik: data.bik || null,
          correspondentAccount: data.correspondentAccount || null,
          phone: data.phone || null,
          email: data.email || null,
          edoParticipantId: data.edoParticipantId || null,
        },
      });
      if (updated.count !== 1) throw new Error('COMPANY_UPDATE_PRECONDITION_FAILED');

      await transaction.auditLog.create({
        data: {
          companyId: membership.companyId,
          actorUserId: session.user.id,
          actorEmailSnapshot: session.user.email,
          action: 'UPDATE',
          entityType: 'SYSTEM',
          entityId: membership.companyId,
          entityLabel: 'Карточка предприятия',
          changes: {
            before: { fields: changedFields },
            after: { fields: changedFields },
          },
        },
      });
    });

    revalidatePath('/profile');
    return { status: 'success', message: 'Реквизиты компании сохранены.' };
  } catch {
    return { status: 'error', message: 'Не удалось сохранить реквизиты компании.' };
  }
}
