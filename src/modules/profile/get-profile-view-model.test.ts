import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuthenticatedSession } from '@/services/auth/session';

const mocks = vi.hoisted(() => ({ findUnique: vi.fn() }));
vi.mock('@/database/prisma/client', () => ({
  prisma: { user: { findUnique: mocks.findUnique } },
}));

import { getProfileViewModel } from './get-profile-view-model';

const session: AuthenticatedSession = {
  user: {
    id: 'user-1',
    email: 'owner@example.test',
    name: 'Павел Седов',
    role: 'SUPER_ADMIN',
    canAccessAdmin: true,
  },
  currentSessionId: 'session-1',
  currentSessionTokenHash: 'token-hash',
  currentSessionExpiresAt: new Date('2026-12-08T10:00:00Z'),
};

function record(role: 'COMPANY_ADMIN' | 'DISPATCHER') {
  return {
    isActive: true,
    createdAt: new Date('2026-01-01T10:00:00Z'),
    updatedAt: new Date('2026-12-01T10:00:00Z'),
    profileBannerPath: null,
    memberships: [
      {
        role,
        company: {
          id: 'company-1',
          name: 'ИП Медведев Сергей Викторович',
          legalName: null,
          entrepreneurName: 'Медведев Сергей Викторович',
          inn: '772500473517',
          kpp: null,
          ogrn: null,
          ogrnip: '326774600538979',
          registrationDate: new Date('2026-07-30T00:00:00Z'),
          registrationAuthority: 'Межрайонная инспекция ФНС № 46 по г. Москве',
          okved: '77.11',
          legalAddress: 'г. Москва, ул. Затонная, д. 4, кв. 119',
          actualAddress: null,
          bankName: 'АО «АЛЬФА-БАНК»',
          settlementAccount: '40802810706600000298',
          bik: '044525593',
          correspondentAccount: '30101810200000000593',
          phone: '+7 917 576-11-77',
          email: 'tg.car@mail.ru',
          edoParticipantId: '2BM-772500473517',
          contractCity: 'Москва',
          directorName: null,
          members: [],
        },
      },
    ],
    sessions: [
      {
        id: 'session-1',
        createdAt: new Date('2026-12-01T10:00:00Z'),
        expiresAt: new Date('2026-12-08T10:00:00Z'),
      },
    ],
  };
}

describe('getProfileViewModel company card', () => {
  beforeEach(() => mocks.findUnique.mockReset());

  it('loads structured company details and allows the owner to manage them', async () => {
    mocks.findUnique.mockResolvedValue(record('COMPANY_ADMIN'));

    const result = await getProfileViewModel(session);

    expect(result.company.id).toBe('company-1');
    expect(result.company.canManage).toBe(true);
    expect(result.company.card).toMatchObject({
      inn: '772500473517',
      ogrnip: '326774600538979',
      registrationDate: '2026-07-30',
      okved: '77.11',
    });
    expect(mocks.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          memberships: expect.objectContaining({
            select: expect.objectContaining({ role: true }),
          }),
        }),
      }),
    );
  });

  it('keeps company details read-only for a dispatcher', async () => {
    mocks.findUnique.mockResolvedValue(record('DISPATCHER'));

    const result = await getProfileViewModel({
      ...session,
      user: { ...session.user, role: 'MEMBER', canAccessAdmin: false },
    });

    expect(result.company.canManage).toBe(false);
  });
});
