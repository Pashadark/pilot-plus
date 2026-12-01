import { readFileSync } from 'node:fs';

import { expect, it } from 'vitest';

const schema = readFileSync('src/database/prisma/schema.prisma', 'utf8');
const configurationMigration = readFileSync(
  'src/database/prisma/migrations/20261201230000_add_company_module_configuration/migration.sql',
  'utf8',
);

it('stores one module override per company and key', () => {
  expect(schema).toContain('model CompanyModuleSetting');
  expect(schema).toContain('moduleSettings');
  expect(schema).toContain('@@unique([companyId, key])');
});

it('stores validated non-secret configuration as json', () => {
  expect(schema).toContain('configuration Json');
  expect(configurationMigration).toContain(
    'ADD COLUMN "configuration" JSONB NOT NULL DEFAULT',
  );
});
