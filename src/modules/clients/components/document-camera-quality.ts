export type DocumentFrameStatus =
  'waiting' | 'too-dark' | 'too-bright' | 'not-aligned' | 'blurred' | 'ready';

export type DocumentFrameQuality = {
  status: DocumentFrameStatus;
  brightness: number;
  contrast: number;
  sharpness: number;
};

type Frame = {
  data: Uint8ClampedArray;
  width: number;
  height: number;
};

function pixelLuminance(data: Uint8ClampedArray, offset: number) {
  return data[offset] * 0.2126 + data[offset + 1] * 0.7152 + data[offset + 2] * 0.0722;
}

export function analyzeDocumentFrame(frame: Frame): DocumentFrameQuality {
  const { data, width, height } = frame;
  if (width < 4 || height < 4 || data.length < width * height * 4) {
    return { status: 'waiting', brightness: 0, contrast: 0, sharpness: 0 };
  }

  let sum = 0;
  let sumSquares = 0;
  let sharpnessSum = 0;
  let count = 0;
  const quadrantSums = [0, 0, 0, 0];
  const quadrantCounts = [0, 0, 0, 0];

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const luminance = pixelLuminance(data, offset);
      sum += luminance;
      sumSquares += luminance * luminance;
      count += 1;

      const quadrant = (y >= height / 2 ? 2 : 0) + (x >= width / 2 ? 1 : 0);
      quadrantSums[quadrant] += luminance;
      quadrantCounts[quadrant] += 1;

      if (x > 0) {
        sharpnessSum += Math.abs(luminance - pixelLuminance(data, offset - 4));
      }
      if (y > 0) {
        sharpnessSum += Math.abs(luminance - pixelLuminance(data, offset - width * 4));
      }
    }
  }

  const brightness = sum / count;
  const contrast = Math.sqrt(Math.max(0, sumSquares / count - brightness * brightness));
  const sharpness = sharpnessSum / Math.max(1, count * 2 - width - height);
  const quadrantBrightness = quadrantSums.map(
    (quadrantSum, index) => quadrantSum / Math.max(1, quadrantCounts[index]),
  );

  let status: DocumentFrameStatus = 'ready';
  if (brightness < 38) status = 'too-dark';
  else if (brightness > 242) status = 'too-bright';
  else if (Math.min(...quadrantBrightness) < Math.max(24, brightness * 0.32)) {
    status = 'not-aligned';
  } else if (contrast < 11 || sharpness < 7) status = 'blurred';

  return { status, brightness, contrast, sharpness };
}

export const documentFrameMessages: Record<DocumentFrameStatus, string> = {
  waiting: 'Наведите камеру на документ',
  'too-dark': 'Недостаточно света',
  'too-bright': 'Уберите блики с документа',
  'not-aligned': 'Покажите документ целиком внутри рамки',
  blurred: 'Кадр размыт — подождите фокусировки',
  ready: 'Документ виден хорошо',
};
