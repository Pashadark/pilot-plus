// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TermsSection } from './TermsSection';

afterEach(cleanup);

describe('TermsSection', () => {
  it('uses canonical rental and mileage calculations', () => {
    render(
      <TermsSection
        state={{
          agreementType: 'STANDARD',
          clientMode: 'existing',
          startsAt: '2026-11-20T10:00',
          endsAt: '2026-11-22T10:00',
          dailyRateMinor: 300000,
          discountPercent: 0,
          depositMinor: 1500000,
        }}
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByText('2 суток')).toBeTruthy();
    expect(screen.getByText('6 000 ₽')).toBeTruthy();
    expect(screen.getByText('400 км на весь договор')).toBeTruthy();
  });

  it('removes the mileage limit for lease-to-own agreements', () => {
    render(
      <TermsSection
        state={{
          agreementType: 'LEASE_TO_OWN',
          clientMode: 'existing',
          startsAt: '2026-11-20T10:00',
          endsAt: '2026-11-22T10:00',
          dailyRateMinor: 300000,
          discountPercent: 0,
        }}
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByText('Без лимита для аренды с выкупом')).toBeTruthy();
  });

  it('uses a percent discount, removes additional services and offers territory choices', () => {
    const onChange = vi.fn();
    render(
      <TermsSection
        state={{
          agreementType: 'STANDARD',
          counterpartyType: 'INDIVIDUAL',
          clientMode: 'existing',
          startsAt: '2026-11-20T10:00',
          endsAt: '2026-11-22T10:00',
          dailyRateMinor: 300000,
          discountPercent: 10,
          territoryRegionCodes: ['77'],
        }}
        regions={[
          { code: '77', name: 'Москва' },
          { code: '50', name: 'Московская область' },
        ]}
        onChange={onChange}
      />,
    );

    expect(screen.getByLabelText('Скидка, %')).toBeTruthy();
    expect(screen.queryByLabelText(/Дополнительные услуги/)).toBeNull();
    expect(screen.getByText('5 400 ₽')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Поиск региона'), {
      target: { value: 'Московская область' },
    });
    expect(screen.queryByLabelText('Москва')).toBeNull();
    expect(screen.getByText('Выбрано: Москва')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Московская область'));
    expect(onChange).toHaveBeenCalledWith({
      territoryRegionCodes: ['77', '50'],
      territory: 'Москва, Московская область',
    });
  });
});
