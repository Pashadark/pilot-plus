import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  membership: vi.fn(),
  build: vi.fn(),
}));

vi.mock('@/services/auth/session', () => ({ getAuthenticatedSession: mocks.session }));
vi.mock('@/database/prisma/client', () => ({
  prisma: { companyMember: { findFirst: mocks.membership } },
}));
vi.mock('@/modules/profile/company-card-docx', () => ({ buildCompanyCardDocx: mocks.build }));

import { GET } from './route';

describe('company card Word download', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.session.mockResolvedValue({
      user: { id: 'user-1', role: 'MEMBER' },
    });
    mocks.build.mockResolvedValue(new Uint8Array([80, 75, 3, 4]));
  });

  it('denies a regular company member', async () => {
    mocks.membership.mockResolvedValue({ role: 'DISPATCHER', company: {} });
    expect((await GET()).status).toBe(403);
    expect(mocks.build).not.toHaveBeenCalled();
  });

  it('returns a private Word download for a company administrator', async () => {
    mocks.membership.mockResolvedValue({
      role: 'COMPANY_ADMIN',
      company: {
        name: 'ИП Медведев',
        legalName: null,
        entrepreneurName: 'Медведев Сергей Викторович',
        inn: '772500473517',
        kpp: null,
        ogrn: null,
        ogrnip: '326774600538979',
        registrationDate: new Date('2026-07-30T00:00:00.000Z'),
        registrationAuthority: 'ФНС № 46',
        okved: '77.11',
        legalAddress: 'Москва',
        actualAddress: null,
        bankName: 'Альфа-Банк',
        settlementAccount: '40802810706600000298',
        bik: '044525593',
        correspondentAccount: '30101810200000000593',
        phone: '+7 917 576-11-77',
        email: 'tg.car@mail.ru',
        edoParticipantId: '2BM-772500473517',
      },
    });

    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    );
    expect(response.headers.get('content-disposition')).toContain('company-card.docx');
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(mocks.build).toHaveBeenCalledWith(expect.objectContaining({ inn: '772500473517' }));
  });
});
