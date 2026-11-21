function firstHeaderValue(value: string | null) {
  return value?.split(',', 1)[0]?.trim() || null;
}

export function hasTrustedSameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin) return false;

  try {
    const requestUrl = new URL(request.url);
    const protocol =
      firstHeaderValue(request.headers.get('x-forwarded-proto')) ??
      requestUrl.protocol.slice(0, -1);
    if (protocol !== 'http' && protocol !== 'https') return false;

    const host =
      firstHeaderValue(request.headers.get('x-forwarded-host')) ??
      firstHeaderValue(request.headers.get('host')) ??
      requestUrl.host;
    const publicOrigin = new URL(`${protocol}://${host}`).origin;

    return new URL(origin).origin === publicOrigin;
  } catch {
    return false;
  }
}
