import { describe, expect, it } from 'vitest';

import { constructorSections, sectionStatus, validateSection } from './flow';
import type { RentalConstructorState } from './types';

const empty: RentalConstructorState = {
  agreementType: 'STANDARD',
  clientMode: 'existing',
};

describe('rental constructor flow', () => {
  it('uses the approved seven sections', () => {
    expect(constructorSections.map((section) => section.id)).toEqual([
      'general',
      'client',
      'documents',
      'vehicle',
      'terms',
      'handover',
      'review',
    ]);
  });

  it('requires a client before documents and rental data', () => {
    expect(validateSection(empty, 'client')).toContain('Сначала выберите тип стороны договора.');
    expect(sectionStatus(empty, 'client')).toBe('error');
  });

  it('marks a valid client section complete', () => {
    const state: RentalConstructorState = {
      ...empty,
      counterpartyType: 'INDIVIDUAL',
      clientId: 'client-1',
      clientFullName: 'Щапова Анна Петровна',
    };

    expect(validateSection(state, 'client')).toEqual([]);
    expect(sectionStatus(state, 'client')).toBe('complete');
  });

  it('reports all unfinished sections during review', () => {
    expect(validateSection(empty, 'review')).toEqual(
      expect.arrayContaining([
        'Не выбрана компания.',
        'Сначала выберите тип стороны договора.',
        'Проверьте паспорт и водительское удостоверение.',
        'Выберите автомобиль.',
        'Укажите срок и стоимость аренды.',
        'Укажите одометр и топливо при выдаче.',
      ]),
    );
  });

  it('validates legal entity requisites before moving on', () => {
    const state: RentalConstructorState = {
      ...empty,
      companyId: 'company-a',
      counterpartyType: 'LEGAL_ENTITY',
      legalEntity: {
        fullName: 'ООО «Ромашка»',
        inn: '7701234567',
        kpp: '770101001',
        ogrn: '1027700000000',
        legalAddress: 'Москва',
        directorName: 'Иванов Иван Иванович',
        representativeAuthority: 'CHARTER',
      },
    };
    expect(validateSection(state, 'general')).toEqual([]);
    expect(validateSection(state, 'client')).toContain('Выберите представителя юридического лица.');
    expect(
      validateSection(
        {
          ...state,
          clientId: 'representative-1',
          legalEntity: { ...state.legalEntity!, inn: '123' },
        },
        'client',
      ),
    ).toContain('ИНН юридического лица должен содержать 10 цифр.');
  });

  it('keeps the first step limited to choosing the counterparty type', () => {
    expect(validateSection({ ...empty, companyId: 'company-a' }, 'general')).toContain(
      'Выберите физическое или юридическое лицо.',
    );
    expect(
      validateSection(
        { ...empty, companyId: 'company-a', counterpartyType: 'LEGAL_ENTITY' },
        'general',
      ),
    ).toEqual([]);
  });
});
