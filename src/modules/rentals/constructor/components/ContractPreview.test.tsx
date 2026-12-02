// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { buildContractPreview } from '../domain/preview';
import { ContractPreview } from './ContractPreview';

afterEach(cleanup);

const preview = buildContractPreview(
  {
    agreementType: 'STANDARD',
    counterpartyType: 'INDIVIDUAL',
    clientMode: 'existing',
    clientFullName: 'Щапова Анна Петровна',
    startsAt: '2026-11-20T10:00',
    endsAt: '2026-11-22T10:00',
    dailyRateMinor: 300000,
  },
  {
    company: { name: 'СУПА ПРО Москва', contractCity: 'Москва' },
    client: { phone: '+7 950 080-99-08' },
    vehicle: { label: 'Toyota Camry', registrationNumber: 'А123ВС777', vin: null },
  },
);

describe('ContractPreview', () => {
  it('always renders a white live contract page before the draft is saved', () => {
    render(<ContractPreview preview={preview} />);

    expect(document.querySelectorAll('[data-contract-page]')).toHaveLength(1);
    expect(screen.getByText('Щапова Анна Петровна')).toBeTruthy();
    expect(screen.getByText('Toyota Camry')).toBeTruthy();
    expect(screen.queryByTitle('Точный предпросмотр договора')).toBeNull();
  });

  it('offers the exact printable document after autosave', () => {
    const source = '/rentals/rental-1/preview?version=2026-11-16T06%3A00%3A00.000Z';
    render(<ContractPreview preview={preview} exactSource={source} />);

    expect(
      screen.getByRole('link', { name: 'Открыть точный документ для печати' }).getAttribute('href'),
    ).toBe(source);
  });
});
