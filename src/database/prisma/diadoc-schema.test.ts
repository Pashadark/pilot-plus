import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const schema = readFileSync('src/database/prisma/schema.prisma', 'utf8');
const migrationPath =
  'src/database/prisma/migrations/20261201190000_add_diadoc_integration/migration.sql';

describe('схема интеграции Контур.Диадока', () => {
  it('хранит один набор зашифрованных реквизитов на компанию', () => {
    expect(schema).toContain('model DiadocIntegration {');
    expect(schema).toContain('companyId            String            @id');
    expect(schema).toContain('apiKeyEncrypted      String');
    expect(schema).toContain('accessTokenEncrypted String');
    expect(schema).not.toMatch(/\n\s+apiKey\s+String/);
    expect(schema).not.toMatch(/\n\s+accessToken\s+String/);
  });

  it('связывает версию документа аренды с одним документом Диадока', () => {
    expect(schema).toContain('model DiadocDocumentLink {');
    expect(schema).toContain('@@unique([companyId, clientDocumentVersionId])');
    expect(schema).toContain('messageId               String');
    expect(schema).toContain('entityId                String');
  });

  it('использует только добавочную миграцию', () => {
    const migration = readFileSync(migrationPath, 'utf8');

    expect(migration).toContain('CREATE TABLE "DiadocIntegration"');
    expect(migration).toContain('CREATE TABLE "DiadocDocumentLink"');
    expect(migration).not.toMatch(/DROP TABLE|TRUNCATE|DELETE FROM/i);
  });
});
