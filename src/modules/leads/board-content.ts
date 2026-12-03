import type { LeadItem } from './types';

type Incoming = { time: string; text: string };
const greeting = /(?:^|[^\p{L}])доброго\s+времени\s+суток(?!\p{L})/iu;
const avitoMarker = /(?:^|\n\n)Авито · ([^\n]+) \(Москва\)\r?\n/gu;
const originalMarker = 'Исходное сообщение:\n';
const historyMarker = '\nПереписка клиента:\n';

export function leadBoardContent(lead: LeadItem) {
  const comment = lead.comment ?? '';
  const incoming: Incoming[] = [];
  let bot = false;
  if (lead.source?.toLocaleLowerCase('ru-RU') === 'авито') {
    const records = [...comment.matchAll(avitoMarker)];
    for (const [index, match] of records.entries()) {
      const fragment = comment.slice(match.index + match[0].length, records[index + 1]?.index);
      const [original, history] = fragment.split(historyMarker, 2);
      const marker = original.indexOf(originalMarker);
      if (marker === -1) continue;
      const text = original.slice(marker + originalMarker.length).trim();
      if (text) incoming.push({ time: match[1], text });
      if (greeting.test(text) || (history && greeting.test(history))) bot = true;
    }
  }
  const latest = incoming.at(-1);
  return {
    name: [lead.name, lead.lastName].filter(Boolean).join(' '),
    latest,
    bot,
    preview: latest?.text ?? (comment.trim() || 'Комментария нет'),
  };
}
