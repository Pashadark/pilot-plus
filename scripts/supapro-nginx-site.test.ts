import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const config = readFileSync(new URL('../deploy/supapro-nginx-site.conf', import.meta.url), 'utf8');

describe('Supa Pro Nginx prefetch policy', () => {
  it('allows profile prefetches while rejecting other background prefetches', () => {
    expect(config).toContain('map "$http_next_router_prefetch:$uri" $supapro_background_prefetch');
    expect(config).toContain('"~^1:/profile$" 0;');
    expect(config).toContain('"~^1:" 1;');
  });
});
