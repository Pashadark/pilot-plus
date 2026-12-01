import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { CompanyCardDetails } from './company-card';

const mocks = vi.hoisted(() => {
  const transaction = {
    company: { updateMany: vi.fn() },
    auditLog: { create: vi.fn() },
  };
  return {
    getSession: vi.fn(),
    membership: vi.fn(),
    transaction,
    runTransaction: vi.fn(async (callback: (tx: typeof transaction) => unknown) =>
      callback(transaction),
    ),
    revalidatePath: vi.fn(),
  };
});

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/services/auth/session', () => ({ getAuthenticatedSession: mocks.getSession }));
vi.mock('@/database/prisma/client', () => ({
  prisma: {
    companyMember: { findFirst: mocks.membership },
    $transaction: mocks.runTransaction,
  },
}));

import { updateCompanyCardAction } from './company-card-actions';

const details: CompanyCardDetails = {
  name: 'ИП Медведев Сергей Викторович',
  legalName: '',
  entrepreneurName: 'Медведев Сергей Викторович',
  inn: '772500473517',
  kpp: '',
  ogrn: '',
  ogrnip: '326774600538979',
  registrationDate: '2026-07-30',
  registrationAuthority: 'Межрайонная инспекция ФНС № 46 по г. Москве',
  okved: '77.11',
  legalAddress: 'г. Москва, ул. Затонная, д. 4, кв. 119',
  actualAddress: '',
  bankName: 'АО «АЛЬФА-БАНК»',
  settlementAccount: '40802810706600000298',
  bik: '044525593',
  correspondentAccount: '30101810200000000593',
  phone: '+7 917 576-11-77',
  email: 'tg.car@mail.ru',
  edoParticipantId: '2BM-772500473517',
};

function form() {
  const data = new FormData();
  for (const [key, value] of Object.entries(details)) data.set(key, value);
  return data;
}

describe('updateCompanyCardAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({
      user: {
        id: 'user-1',
        email: 'owner@example.test',
        name: 'Павел Седов',
        role: 'MEMBER',
        canAccessAdmin: false,
      },
    });
    mocks.transaction.company.updateMany.mockResolvedValue({ count: 1 });
    mocks.transaction.auditLog.create.mockResolvedValue({ id: 'audit-1' });
  });

  it('rejects a request without an authenticated session', async () => {
    mocks.getSession.mockResolvedValue(null);

    await expect(updateCompanyCardAction({ status: 'idle' }, form())).resolves.toEqual({
      status: 'error',
      message: 'Сессия истекла. Войдите снова.',
    });
    expect(mocks.runTransaction).not.toHaveBeenCalled();
  });

  it('rejects a company member without management permission', async () => {
    mocks.membership.mockResolvedValue({ companyId: 'company-1', role: 'DISPATCHER' });

    await expect(updateCompanyCardAction({ status: 'idle' }, form())).resolves.toEqual({
      status: 'error',
      message: 'Недостаточно прав для изменения реквизитов.',
    });
    expect(mocks.runTransaction).not.toHaveBeenCalled();
  });

  it('updates only the current company and writes a redacted audit record', async () => {
    mocks.membership.mockResolvedValue({ companyId: 'company-1', role: 'COMPANY_ADMIN' });

    await expect(updateCompanyCardAction({ status: 'idle' }, form())).resolves.toEqual({
      status: 'success',
      message: 'Реквизиты компании сохранены.',
    });

    expect(mocks.transaction.company.updateMany).toHaveBeenCalledWith({
      where: { id: 'company-1', members: { some: { userId: 'user-1' } } },
      data: expect.objectContaining({
        inn: '772500473517',
        registrationDate: new Date('2026-07-30T00:00:00.000Z'),
      }),
    });
    expect(mocks.transaction.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        companyId: 'company-1',
        actorUserId: 'user-1',
        actorEmailSnapshot: 'owner@example.test',
        action: 'UPDATE',
        entityType: 'SYSTEM',
        entityId: 'company-1',
      }),
    });
    expect(JSON.stringify(mocks.transaction.auditLog.create.mock.calls)).not.toContain(
      '40802810706600000298',
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/profile');
  });
});
