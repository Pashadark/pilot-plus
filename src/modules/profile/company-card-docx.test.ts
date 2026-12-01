import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';

import type { CompanyCardDetails } from './company-card';
import { buildCompanyCardDocx } from './company-card-docx';

const details: CompanyCardDetails = {
  name: 'ИП Медведев Сергей Викторович',
  legalName: '',
  entrepreneurName: 'Медведев Сергей Викторович',
  inn: '772500473517',
  kpp: '',
  ogrn: '',
  ogrnip: '326774600538979',
  registrationDate: '2026-07-30',
  registrationAuthority: 'Межрайонная инспекция ФНС № 46 по г. Москве',
  okved: '77.11',
  legalAddress: 'г. Москва, ул. Затонная, д. 4, кв. 119',
  actualAddress: '',
  bankName: 'АО «АЛЬФА-БАНК»',
  settlementAccount: '40802810706600000298',
  bik: '044525593',
  correspondentAccount: '30101810200000000593',
  phone: '+7 917 576-11-77',
  email: 'tg.car@mail.ru',
  edoParticipantId: '2BM-772500473517',
};

describe('buildCompanyCardDocx', () => {
  it('creates a Word enterprise card with the stored details', async () => {
    const bytes = await buildCompanyCardDocx(details);
    const archive = await JSZip.loadAsync(bytes);
    const xml = await archive.file('word/document.xml')!.async('string');

    expect(xml).toContain('КАРТОЧКА ПРЕДПРИЯТИЯ');
    expect(xml).toContain('772500473517');
    expect(xml).toContain('АО «АЛЬФА-БАНК»');
    expect(xml).toContain('30.07.2026');
    expect(xml).not.toContain('Юридическое наименование</w:t>');
  });
});
