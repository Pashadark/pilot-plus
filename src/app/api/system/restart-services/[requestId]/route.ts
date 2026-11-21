import { readServiceRestartStatus } from '@/modules/system-health/restart-services.server';
import { canViewMonitor } from '@/modules/system-health/monitor-model';
import { readSession } from '@/services/auth/session';

const noStore = { 'Cache-Control': 'private, no-store' };
const requestIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

export async function GET(
  _request: Request,
  context: { params: Promise<{ requestId: string }> },
) {
  const user = await readSession();
  if (!user || !canViewMonitor(user)) {
    return Response.json(
      { error: user ? 'FORBIDDEN' : 'UNAUTHORIZED' },
      { status: user ? 403 : 401, headers: noStore },
    );
  }
  const { requestId } = await context.params;
  if (!requestIdPattern.test(requestId)) {
    return Response.json({ error: 'RESTART_NOT_FOUND' }, { status: 404, headers: noStore });
  }
  const status = await readServiceRestartStatus(requestId);
  if (!status) {
    return Response.json({ error: 'RESTART_NOT_FOUND' }, { status: 404, headers: noStore });
  }
  return Response.json(status, { headers: noStore });
}
