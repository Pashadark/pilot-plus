'use client';

import ReactDOM from 'react-dom';

const MAP_ORIGINS = [
  'https://tiles.openfreemap.org',
  'https://tile.openstreetmap.org',
] as const;

export function MapResourceHints() {
  for (const origin of MAP_ORIGINS) {
    ReactDOM.prefetchDNS(origin);
    ReactDOM.preconnect(origin, { crossOrigin: 'anonymous' });
  }

  return null;
}
