import { readFileSync } from 'node:fs';

import { expect, it } from 'vitest';

const schema = readFileSync('src/database/prisma/schema.prisma', 'utf8');

it('stores one module override per company and key', () => {
  expect(schema).toContain('model CompanyModuleSetting');
  expect(schema).toContain('moduleSettings');
  expect(schema).toContain('@@unique([companyId, key])');
});
