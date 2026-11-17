import 'server-only';

import { prisma } from '@/database/prisma/client';
import { getAuthenticatedSession } from '@/services/auth/session';

export async function getCompanyAutomationAccess() {
  const session = await getAuthenticatedSession();
  if (!session) return null;

  const membership = await prisma.companyMember.findFirst({
    where: { userId: session.user.id },
    orderBy: { createdAt: 'asc' },
    select: { companyId: true },
  });
  if (!membership) return null;

  return {
    userId: session.user.id,
    email: session.user.email,
    companyId: membership.companyId,
    canManage: session.user.role === 'SUPER_ADMIN',
  };
}
