import { getStaffTelegramCheck } from '@/modules/system-health/telegram-system-check.server';
import { canViewMonitor } from '@/modules/system-health/monitor-model';
import { readSession } from '@/services/auth/session';

const noStore = { 'Cache-Control': 'private, no-store' };
const checkIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

export async function GET(
  _request: Request,
  context: { params: Promise<{ key: string; checkId: string }> },
) {
  const user = await readSession();
  if (!user || !canViewMonitor(user)) {
    return Response.json(
      { error: user ? 'FORBIDDEN' : 'UNAUTHORIZED' },
      { status: user ? 403 : 401, headers: noStore },
    );
  }

  const { key, checkId } = await context.params;
  if (key !== 'bot-process' || !checkIdPattern.test(checkId)) {
    return Response.json({ error: 'CHECK_NOT_FOUND' }, { status: 404, headers: noStore });
  }

  try {
    const result = await getStaffTelegramCheck(checkId, { id: user.id, email: user.email });
    if (!result) {
      return Response.json({ error: 'CHECK_NOT_FOUND' }, { status: 404, headers: noStore });
    }
    return Response.json(result, { headers: noStore });
  } catch {
    return Response.json(
      { error: 'SYSTEM_CHECK_STATUS_FAILED' },
      { status: 503, headers: noStore },
    );
  }
}
