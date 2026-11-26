import { readdir } from 'node:fs/promises';
import path from 'node:path';

import sharp from 'sharp';

export async function validateBotEventVisuals(keys, root = process.cwd()) {
  const directory = path.join(root, 'public', 'bot-events', 'v1');
  const expectedFiles = keys.map((key) => `${key}.png`).sort();
  const actualFiles = (await readdir(directory)).filter((name) => name.endsWith('.png')).sort();

  if (actualFiles.join('\n') !== expectedFiles.join('\n')) {
    throw new Error(
      `Набор изображений событий не совпадает с манифестом.\nОжидалось: ${expectedFiles.join(', ')}\nНайдено: ${actualFiles.join(', ')}`,
    );
  }

  await Promise.all(
    expectedFiles.map(async (fileName) => {
      const metadata = await sharp(path.join(directory, fileName)).metadata();
      if (metadata.format !== 'png' || metadata.width !== 1280 || metadata.height !== 427) {
        throw new Error(
          `${fileName}: требуется PNG 1280×427, найдено ${metadata.format ?? 'unknown'} ${metadata.width ?? '?'}×${metadata.height ?? '?'}`,
        );
      }
    }),
  );

  return { count: expectedFiles.length, width: 1280, height: 427, format: 'png' };
}
