import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const schema = readFileSync('src/database/prisma/schema.prisma', 'utf8');
const migration = readFileSync(
  'src/database/prisma/migrations/20261201213000_add_company_module_ratings/migration.sql',
  'utf8',
);

describe('схема рейтинга модулей компании', () => {
  it('stores one bounded score per company, user and module', () => {
    expect(schema).toContain('model CompanyModuleRating {');
    expect(schema).toContain('@@unique([companyId, userId, key])');
    expect(schema).toContain('@@index([companyId, key])');
    expect(migration).toContain('CREATE TABLE "CompanyModuleRating"');
    expect(migration).toContain('CHECK ("score" BETWEEN 1 AND 5)');
    expect(migration).toContain('ON DELETE CASCADE');
  });
});
