import type {
  RentalConstructorSectionId,
  RentalConstructorSectionStatus,
  RentalConstructorState,
} from './types';

export const constructorSections = [
  { id: 'general', label: 'Общие данные' },
  { id: 'client', label: 'Клиент' },
  { id: 'documents', label: 'Документы' },
  { id: 'vehicle', label: 'Автомобиль' },
  { id: 'terms', label: 'Условия аренды' },
  { id: 'handover', label: 'Выдача автомобиля' },
  { id: 'review', label: 'Проверка' },
] as const satisfies readonly {
  id: RentalConstructorSectionId;
  label: string;
}[];

export function validateSection(
  state: RentalConstructorState,
  id: RentalConstructorSectionId,
): string[] {
  if (id === 'general') {
    if (!state.companyId) return ['Не выбрана компания.'];
    if (!state.counterpartyType) return ['Выберите физическое или юридическое лицо.'];
    return [];
  }
  if (id === 'client') {
    if (!state.counterpartyType) return ['Сначала выберите тип стороны договора.'];
    if (state.counterpartyType === 'INDIVIDUAL') {
      return state.clientId ? [] : ['Выберите или создайте клиента.'];
    }
    const legal = state.legalEntity;
    if (!legal?.fullName.trim()) return ['Укажите полное наименование юридического лица.'];
    if (!/^\d{10}$/u.test(legal.inn)) return ['ИНН юридического лица должен содержать 10 цифр.'];
    if (!/^\d{9}$/u.test(legal.kpp)) return ['КПП должен содержать 9 цифр.'];
    if (!/^\d{13}$/u.test(legal.ogrn)) return ['ОГРН должен содержать 13 цифр.'];
    if (!legal.legalAddress.trim()) return ['Укажите юридический адрес.'];
    if (!legal.directorName.trim()) return ['Укажите ФИО руководителя.'];
    if (
      legal.representativeAuthority === 'POWER_OF_ATTORNEY' &&
      !legal.representativeAuthorityDetails?.trim()
    ) {
      return ['Укажите номер и дату доверенности.'];
    }
    return state.clientId ? [] : ['Выберите представителя юридического лица.'];
  }
  if (id === 'documents') {
    return state.documentsReady ? [] : ['Проверьте паспорт и водительское удостоверение.'];
  }
  if (id === 'vehicle') {
    if (!state.vehicleId) return ['Выберите автомобиль.'];
    return state.vehicleAvailable === false ? ['Автомобиль недоступен на выбранный период.'] : [];
  }
  if (id === 'terms') {
    if ((state.discountPercent ?? 0) < 0 || (state.discountPercent ?? 0) > 20) {
      return ['Скидка должна быть от 0 до 20%.'];
    }
    return state.startsAt && state.endsAt && state.dailyRateMinor !== undefined
      ? []
      : ['Укажите срок и стоимость аренды.'];
  }
  if (id === 'handover') {
    if (state.startMileageKm === undefined || state.startFuelPercent === undefined) {
      return ['Укажите одометр и топливо при выдаче.'];
    }
    if (
      (state.allowedDrivers ?? []).some(
        (driver) =>
          !driver.fullName.trim() ||
          !/^\d{4}$/u.test(driver.licenseSeries) ||
          !/^\d{6}$/u.test(driver.licenseNumber),
      )
    ) {
      return ['Проверьте ФИО, серию и номер удостоверения допущенных водителей.'];
    }
    return [];
  }
  return constructorSections
    .filter((section) => section.id !== 'review')
    .flatMap((section) => validateSection(state, section.id));
}

export function sectionStatus(
  state: RentalConstructorState,
  id: RentalConstructorSectionId,
): RentalConstructorSectionStatus {
  return validateSection(state, id).length ? 'error' : 'complete';
}
