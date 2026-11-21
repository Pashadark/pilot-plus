// @vitest-environment jsdom

import { render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { MapResourceHints } from './MapResourceHints';

const resourceHints = vi.hoisted(() => ({
  preconnect: vi.fn(),
  prefetchDNS: vi.fn(),
}));

vi.mock('react-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-dom')>();

  return {
    ...actual,
    default: {
      ...actual,
      preconnect: resourceHints.preconnect,
      prefetchDNS: resourceHints.prefetchDNS,
    },
  };
});

it('заранее подготавливает соединения с основной и резервной картой', () => {
  render(<MapResourceHints />);

  expect(resourceHints.prefetchDNS).toHaveBeenCalledWith('https://tiles.openfreemap.org');
  expect(resourceHints.prefetchDNS).toHaveBeenCalledWith('https://tile.openstreetmap.org');
  expect(resourceHints.preconnect).toHaveBeenCalledWith('https://tiles.openfreemap.org', {
    crossOrigin: 'anonymous',
  });
  expect(resourceHints.preconnect).toHaveBeenCalledWith('https://tile.openstreetmap.org', {
    crossOrigin: 'anonymous',
  });
});
