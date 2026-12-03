// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { updateLeadStatusAction } from '../actions';
import type { LeadItem } from '../types';
import { LeadsPage } from './LeadsPage';

vi.mock('../actions', () => ({
  createLeadAction: vi.fn(),
  updateLeadStatusAction: vi.fn(),
}));

const lead: LeadItem = {
  id: 'lead-1',
  companyName: 'СУПА ПРО',
  name: 'Илья Миронов',
  lastName: null,
  phone: '',
  source: 'Авито',
  comment: 'Авито · 03.12.26, 11:24 (Москва)\nИсходное сообщение:\nЕсть машина?',
  status: 'NEW',
  assignedToName: 'Анна К.',
  nextContactAt: null,
  createdAt: '2026-12-03T08:24:00.000Z',
};

const bot: LeadItem = {
  ...lead,
  id: 'lead-2',
  name: 'Артём Сорокин',
  comment: 'Авито · 03.12.26, 11:18 (Москва)\nИсходное сообщение:\nДоброго времени суток!',
};

function column(name: string) {
  return within(screen.getByRole('region', { name }));
}

function dragToContacted() {
  const transfer = { setData: vi.fn(), effectAllowed: '', dropEffect: '' };
  fireEvent.dragStart(screen.getByRole('article', { name: lead.name }), { dataTransfer: transfer });
  fireEvent.dragOver(screen.getByRole('region', { name: 'Связались' }), { dataTransfer: transfer });
  fireEvent.drop(screen.getByRole('region', { name: 'Связались' }), { dataTransfer: transfer });
}

describe('Leads board', () => {
  beforeEach(() => vi.resetAllMocks());
  afterEach(cleanup);

  it('moves a dropped card immediately and saves the real status', async () => {
    let finish!: () => void;
    vi.mocked(updateLeadStatusAction).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const { rerender } = render(<LeadsPage companies={[]} leads={[lead]} />);
    dragToContacted();

    expect(column('Связались').getByRole('article', { name: lead.name })).toBeTruthy();
    const form = vi.mocked(updateLeadStatusAction).mock.calls[0][0];
    expect(Object.fromEntries(form)).toEqual({
      leadId: lead.id,
      status: 'CONTACTED',
      expectedStatus: 'NEW',
    });
    await act(async () => {
      rerender(<LeadsPage companies={[]} leads={[{ ...lead, status: 'CONTACTED' }]} />);
      finish();
    });
    expect(column('Связались').getByRole('article', { name: lead.name })).toBeTruthy();
  });

  it('returns a card to its prior column when the save fails', async () => {
    vi.mocked(updateLeadStatusAction).mockRejectedValue(new Error('Save failed'));
    render(<LeadsPage companies={[]} leads={[lead]} />);
    dragToContacted();
    expect((await screen.findByRole('alert')).textContent).toContain('Не удалось перенести заявку');
    expect(await column('Новые').findByRole('article', { name: lead.name })).toBeTruthy();
  });

  it('offers the same move through a status control without dragging', async () => {
    vi.mocked(updateLeadStatusAction).mockResolvedValue(undefined);
    render(<LeadsPage companies={[]} leads={[lead]} />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Переместить: Илья Миронов' }), {
      target: { value: 'QUALIFIED' },
    });
    await act(async () => {});

    expect(vi.mocked(updateLeadStatusAction).mock.calls[0][0].get('status')).toBe('QUALIFIED');
  });

  it('can filter the incoming greeting without mistaking a manual note for an incoming message', () => {
    const manual = {
      ...bot,
      id: 'lead-3',
      name: 'Мария Волкова',
      source: 'Телефон',
      comment: 'Доброго времени суток',
    };
    render(<LeadsPage companies={[]} leads={[lead, bot, manual]} />);
    expect(within(screen.getByRole('article', { name: bot.name })).getByText('Бот')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Боты' }));
    expect(screen.getByRole('article', { name: bot.name })).toBeTruthy();
    expect(screen.queryByRole('article', { name: manual.name })).toBeNull();
    expect(screen.queryByRole('article', { name: lead.name })).toBeNull();
  });

  it('keeps completed leads accessible in a separate view', () => {
    render(<LeadsPage companies={[]} leads={[{ ...lead, status: 'BOOKED' }]} />);
    expect(screen.queryByRole('article', { name: lead.name })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Завершённые' }));
    expect(column('Перешли в аренду').getByRole('article', { name: lead.name })).toBeTruthy();
  });

  it('opens the creation form without taking up space on the board', () => {
    render(<LeadsPage companies={[]} leads={[]} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Новая заявка' }));
    expect(
      within(screen.getByRole('dialog', { name: 'Новая заявка' })).getByText('Следующий контакт'),
    ).toBeTruthy();
  });
});
