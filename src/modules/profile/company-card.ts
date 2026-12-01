import { z } from 'zod';

export type CompanyCardDetails = {
  name: string;
  legalName: string;
  entrepreneurName: string;
  inn: string;
  kpp: string;
  ogrn: string;
  ogrnip: string;
  registrationDate: string;
  registrationAuthority: string;
  okved: string;
  legalAddress: string;
  actualAddress: string;
  bankName: string;
  settlementAccount: string;
  bik: string;
  correspondentAccount: string;
  phone: string;
  email: string;
  edoParticipantId: string;
};

export type CompanyCardField = keyof CompanyCardDetails;

export type CompanyCardActionState = {
  status: 'idle' | 'success' | 'error';
  message?: string;
  fieldErrors?: Partial<Record<CompanyCardField, string>>;
};

const optionalDigits = (length: number, label: string) =>
  z
    .string()
    .trim()
    .refine((value) => value === '' || new RegExp(`^\\d{${length}}$`, 'u').test(value), {
      message: `${label}: требуется ${length} цифр`,
    });

const today = () => new Date().toISOString().slice(0, 10);

const companyCardSchema = z.object({
  name: z.string().trim().min(1, 'Укажите название').max(200, 'Название слишком длинное'),
  legalName: z.string().trim().max(300, 'Юридическое наименование слишком длинное'),
  entrepreneurName: z.string().trim().max(200, 'Ф. И. О. слишком длинное'),
  inn: z
    .string()
    .trim()
    .refine((value) => value === '' || /^\d{10}(?:\d{2})?$/u.test(value), {
      message: 'ИНН должен содержать 10 или 12 цифр',
    }),
  kpp: optionalDigits(9, 'КПП'),
  ogrn: optionalDigits(13, 'ОГРН'),
  ogrnip: optionalDigits(15, 'ОГРНИП'),
  registrationDate: z
    .string()
    .trim()
    .refine((value) => value === '' || /^\d{4}-\d{2}-\d{2}$/u.test(value), {
      message: 'Укажите корректную дату регистрации',
    })
    .refine((value) => value === '' || value <= today(), {
      message: 'Дата регистрации не может быть в будущем',
    }),
  registrationAuthority: z.string().trim().max(500, 'Название органа слишком длинное'),
  okved: z.string().trim().max(32, 'ОКВЭД слишком длинный'),
  legalAddress: z.string().trim().max(500, 'Юридический адрес слишком длинный'),
  actualAddress: z.string().trim().max(500, 'Фактический адрес слишком длинный'),
  bankName: z.string().trim().max(300, 'Название банка слишком длинное'),
  settlementAccount: optionalDigits(20, 'Расчётный счёт'),
  bik: optionalDigits(9, 'БИК'),
  correspondentAccount: optionalDigits(20, 'Корреспондентский счёт'),
  phone: z.string().trim().max(64, 'Телефон слишком длинный'),
  email: z
    .string()
    .trim()
    .refine((value) => value === '' || z.string().email().safeParse(value).success, {
      message: 'Укажите корректный email',
    }),
  edoParticipantId: z.string().trim().max(160, 'Идентификатор ЭДО слишком длинный'),
});

const fields = Object.keys(companyCardSchema.shape) as CompanyCardField[];

export function parseCompanyCardInput(
  formData: FormData,
): { ok: true; data: CompanyCardDetails } | { ok: false; state: CompanyCardActionState } {
  const parsed = companyCardSchema.safeParse(
    Object.fromEntries(fields.map((field) => [field, String(formData.get(field) ?? '')])),
  );
  if (parsed.success) return { ok: true, data: parsed.data };

  const fieldErrors: Partial<Record<CompanyCardField, string>> = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && fields.includes(field as CompanyCardField)) {
      fieldErrors[field as CompanyCardField] ??= issue.message;
    }
  }
  return {
    ok: false,
    state: { status: 'error', message: 'Проверьте реквизиты.', fieldErrors },
  };
}

const rowDefinitions: ReadonlyArray<{ label: string; key: CompanyCardField }> = [
  { label: 'Название', key: 'name' },
  { label: 'Юридическое наименование', key: 'legalName' },
  { label: 'Ф. И. О. предпринимателя', key: 'entrepreneurName' },
  { label: 'ИНН', key: 'inn' },
  { label: 'КПП', key: 'kpp' },
  { label: 'ОГРН', key: 'ogrn' },
  { label: 'ОГРНИП', key: 'ogrnip' },
  { label: 'Дата регистрации', key: 'registrationDate' },
  { label: 'Регистрирующий орган', key: 'registrationAuthority' },
  { label: 'ОКВЭД', key: 'okved' },
  { label: 'Юридический адрес', key: 'legalAddress' },
  { label: 'Фактический адрес', key: 'actualAddress' },
  { label: 'Расчётный счёт', key: 'settlementAccount' },
  { label: 'Наименование банка', key: 'bankName' },
  { label: 'БИК', key: 'bik' },
  { label: 'Корреспондентский счёт', key: 'correspondentAccount' },
  { label: 'Телефон', key: 'phone' },
  { label: 'Email', key: 'email' },
  { label: 'Идентификатор участника ЭДО (GUID)', key: 'edoParticipantId' },
];

export function companyCardRows(details: CompanyCardDetails) {
  return rowDefinitions
    .map(({ label, key }) => ({ label, value: details[key].trim() }))
    .filter(({ value }) => value.length > 0);
}

export function companyCardClipboardText(details: CompanyCardDetails) {
  return ['КАРТОЧКА ПРЕДПРИЯТИЯ', ...companyCardRows(details).map(({ label, value }) => `${label}: ${value}`)].join(
    '\n',
  );
}
