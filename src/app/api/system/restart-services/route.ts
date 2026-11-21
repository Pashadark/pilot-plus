import { requestServiceRestart } from '@/modules/system-health/restart-services.server';
import { canViewMonitor } from '@/modules/system-health/monitor-model';
import { hasTrustedSameOrigin } from '@/modules/system-health/request-origin';
import { readSession } from '@/services/auth/session';

const noStore = { 'Cache-Control': 'private, no-store' };

export async function POST(request: Request) {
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'INVALID_JSON' }, { status: 400, headers: noStore });
  }
  const confirmation =
    body && typeof body === 'object' && 'confirmation' in body
      ? (body as { confirmation?: unknown }).confirmation
      : null;
  if (confirmation !== 'ПЕРЕЗАПУСТИТЬ') {
    return Response.json(
      { error: 'RESTART_CONFIRMATION_INVALID' },
      { status: 400, headers: noStore },
    );
  }

  try {
    const result = await requestServiceRestart({
      confirmation,
      actor: { id: user.id, email: user.email },
    });
    return Response.json(result, { status: 202, headers: noStore });
  } catch (error) {
    const code = error instanceof Error ? error.message : '';
    if (code === 'RESTART_COOLDOWN') {
      return Response.json({ error: code }, { status: 429, headers: noStore });
    }
    if (code === 'RESTART_CONFIRMATION_INVALID') {
      return Response.json({ error: code }, { status: 400, headers: noStore });
    }
    return Response.json(
      { error: 'RESTART_REQUEST_FAILED' },
      { status: 503, headers: noStore },
    );
  }
}
