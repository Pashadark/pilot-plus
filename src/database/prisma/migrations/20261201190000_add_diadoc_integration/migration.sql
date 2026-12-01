CREATE TYPE "DiadocEnvironment" AS ENUM ('TEST', 'PRODUCTION');

CREATE TYPE "DiadocDocumentStatus" AS ENUM (
  'DRAFT',
  'WAITING_FOR_SIGNATURE',
  'SIGNED',
  'DECLINED',
  'CLARIFICATION_REQUESTED',
  'ANNULLED',
  'SYNC_ERROR'
);

CREATE TABLE "DiadocIntegration" (
  "companyId" TEXT NOT NULL,
  "environment" "DiadocEnvironment" NOT NULL DEFAULT 'PRODUCTION',
  "boxId" VARCHAR(191) NOT NULL,
  "apiKeyEncrypted" TEXT NOT NULL,
  "accessTokenEncrypted" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "verifiedAt" TIMESTAMP(3) WITH TIME ZONE,
  "lastSuccessAt" TIMESTAMP(3) WITH TIME ZONE,
  "lastErrorCode" TEXT,
  "eventCursor" TEXT,
  "createdAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL,

  CONSTRAINT "DiadocIntegration_pkey" PRIMARY KEY ("companyId")
);

CREATE TABLE "DiadocDocumentLink" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "rentalId" TEXT NOT NULL,
  "clientDocumentId" TEXT NOT NULL,
  "clientDocumentVersionId" TEXT NOT NULL,
  "boxId" VARCHAR(191) NOT NULL,
  "messageId" VARCHAR(191) NOT NULL,
  "entityId" VARCHAR(191) NOT NULL,
  "status" "DiadocDocumentStatus" NOT NULL DEFAULT 'DRAFT',
  "sentAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastSyncedAt" TIMESTAMP(3) WITH TIME ZONE,
  "lastErrorCode" TEXT,
  "createdAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL,

  CONSTRAINT "DiadocDocumentLink_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DiadocDocumentLink_companyId_clientDocumentVersionId_key"
  ON "DiadocDocumentLink"("companyId", "clientDocumentVersionId");
CREATE UNIQUE INDEX "DiadocDocumentLink_companyId_messageId_entityId_key"
  ON "DiadocDocumentLink"("companyId", "messageId", "entityId");
CREATE INDEX "DiadocDocumentLink_companyId_status_lastSyncedAt_idx"
  ON "DiadocDocumentLink"("companyId", "status", "lastSyncedAt");
CREATE INDEX "DiadocDocumentLink_companyId_rentalId_idx"
  ON "DiadocDocumentLink"("companyId", "rentalId");

ALTER TABLE "DiadocIntegration"
  ADD CONSTRAINT "DiadocIntegration_companyId_fkey"
  FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DiadocDocumentLink"
  ADD CONSTRAINT "DiadocDocumentLink_companyId_fkey"
  FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DiadocDocumentLink"
  ADD CONSTRAINT "DiadocDocumentLink_companyId_rentalId_fkey"
  FOREIGN KEY ("companyId", "rentalId") REFERENCES "Rental"("companyId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DiadocDocumentLink"
  ADD CONSTRAINT "DiadocDocumentLink_clientDocumentId_clientDocumentVersionId_fkey"
  FOREIGN KEY ("clientDocumentId", "clientDocumentVersionId") REFERENCES "ClientDocumentVersion"("documentId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
