'use client';

import { useState } from 'react';
import { FiStar } from 'react-icons/fi';

import { useToast } from '@/shared/providers/ToastProvider';

import { rateCompanyModuleAction } from '../server/actions';
import type { CompanyModuleKey, ModuleRatingData } from '../types';

function ratingLabel(rating: ModuleRatingData) {
  if (rating.average === null || rating.count === 0) return 'Нет оценок';
  const countLabel =
    rating.count % 10 === 1 && rating.count % 100 !== 11
      ? 'оценка'
      : rating.count % 10 >= 2 &&
          rating.count % 10 <= 4 &&
          (rating.count % 100 < 12 || rating.count % 100 > 14)
        ? 'оценки'
        : 'оценок';
  return `${rating.average.toFixed(1).replace('.', ',')} · ${rating.count} ${countLabel}`;
}

export function ModuleRating({
  moduleKey,
  title,
  initialRating,
  onSaved,
}: {
  moduleKey: CompanyModuleKey;
  title: string;
  initialRating: ModuleRatingData;
  onSaved: (rating: ModuleRatingData) => void;
}) {
  const [rating, setRating] = useState(initialRating);
  const [pending, setPending] = useState(false);
  const { showToast } = useToast();
  const visibleScore = rating.userScore ?? (rating.average === null ? 0 : Math.round(rating.average));

  async function save(score: number) {
    if (pending) return;
    setPending(true);
    const result = await rateCompanyModuleAction({ key: moduleKey, score });
    if (!result.ok) {
      showToast({ tone: 'danger', title: result.message });
      setPending(false);
      return;
    }
    setRating(result.rating);
    onSaved(result.rating);
    showToast({ tone: 'success', title: `Оценка модуля «${title}» сохранена.` });
    setPending(false);
  }

  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold text-[var(--color-text)]">Оценка модуля</p>
      <div
        role="radiogroup"
        aria-label={`Оценка модуля ${title}`}
        aria-busy={pending}
        className="mt-2 flex items-center gap-0.5"
      >
        {[1, 2, 3, 4, 5].map((score) => {
          const selected = rating.userScore === score;
          const filled = score <= visibleScore;
          return (
            <button
              key={score}
              type="button"
              role="radio"
              aria-label={`Оценить ${title} на ${score} из 5`}
              aria-checked={selected}
              disabled={pending}
              onClick={() => void save(score)}
              className="grid size-7 place-items-center rounded-md text-amber-400 transition-colors hover:bg-amber-400/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] disabled:cursor-wait disabled:opacity-55"
            >
              <FiStar aria-hidden="true" className="size-4" fill={filled ? 'currentColor' : 'none'} />
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-[10px] text-[var(--color-text-secondary)]">
        {ratingLabel(rating)}
      </p>
    </div>
  );
}
