import { runActiveSystemCheck } from '@/modules/system-health/active-checks.server';
import { isSystemCheckKey } from '@/modules/system-health/active-check-types';
import { canViewMonitor } from '@/modules/system-health/monitor-model';
import { hasTrustedSameOrigin } from '@/modules/system-health/request-origin';
import { startStaffTelegramCheck } from '@/modules/system-health/telegram-system-check.server';
import { readSession } from '@/services/auth/session';

const noStore = { 'Cache-Control': 'private, no-store' };

export async function POST(
  request: Request,
  context: { params: Promise<{ key: string }> },
) {
  const user = await readSession();
  if (!user || !canViewMonitor(user)) {
    return Response.json(
      { error: user ? 'FORBIDDEN' : 'UNAUTHORIZED' },
      { status: user ? 403 : 401, headers: noStore },
    );
  }

  if (!request.headers.get('content-type')?.toLowerCase().includes('application/json')) {
    return Response.json({ error: 'JSON_REQUIRED' }, { status: 415, headers: noStore });
  }
  if (!hasTrustedSameOrigin(request)) {
    return Response.json({ error: 'INVALID_ORIGIN' }, { status: 403, headers: noStore });
  }

  const { key } = await context.params;
  if (!isSystemCheckKey(key)) {
    return Response.json({ error: 'CHECK_NOT_FOUND' }, { status: 404, headers: noStore });
  }

  try {
    const result =
      key === 'bot-process'
        ? await startStaffTelegramCheck({ id: user.id, email: user.email })
        : await runActiveSystemCheck(key, user.id);
    return Response.json(result, { headers: noStore });
  } catch {
    return Response.json(
      { error: 'SYSTEM_CHECK_FAILED' },
      { status: 503, headers: noStore },
    );
  }
}
