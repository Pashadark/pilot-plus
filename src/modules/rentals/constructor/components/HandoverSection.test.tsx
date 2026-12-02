// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { RentalConstructorState } from '../domain/types';
import { HandoverSection } from './HandoverSection';

afterEach(cleanup);

describe('HandoverSection', () => {
  it('collects issuance readings and only explicit received-payment flags', () => {
    const onChange = vi.fn();
    const state: RentalConstructorState = {
      agreementType: 'STANDARD',
      clientMode: 'existing',
      depositMinor: 1_500_000,
    };
    render(<HandoverSection state={state} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText('Одометр при выдаче, км *'), {
      target: { value: '84639' },
    });
    fireEvent.click(screen.getByLabelText('Аренда оплачена'));

    expect(onChange).toHaveBeenCalledWith({ startMileageKm: 84639 });
    expect(onChange).toHaveBeenCalledWith({ rentReceived: true });
    expect(screen.getByLabelText('Залог получен')).toBeTruthy();
    expect(screen.queryByLabelText('Место выдачи')).toBeNull();
    expect(screen.queryByLabelText('Место возврата')).toBeNull();
  });

  it('collects allowed drivers as structured license fields', () => {
    const onChange = vi.fn();
    render(
      <HandoverSection
        state={{ agreementType: 'STANDARD', clientMode: 'existing', allowedDrivers: [] }}
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Добавить водителя' }));
    expect(onChange).toHaveBeenCalledWith({
      allowedDrivers: [{ fullName: '', licenseSeries: '', licenseNumber: '' }],
    });
  });
});
