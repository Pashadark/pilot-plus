-- CreateTable
CREATE TABLE "CompanyModuleSetting" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "key" VARCHAR(64) NOT NULL,
    "enabled" BOOLEAN NOT NULL,
    "lastRunAt" TIMESTAMP(3) WITH TIME ZONE,
    "lastSuccessAt" TIMESTAMP(3) WITH TIME ZONE,
    "lastErrorCode" TEXT,
    "createdAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL,

    CONSTRAINT "CompanyModuleSetting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CompanyModuleSetting_companyId_key_key" ON "CompanyModuleSetting"("companyId", "key");

-- CreateIndex
CREATE INDEX "CompanyModuleSetting_companyId_enabled_idx" ON "CompanyModuleSetting"("companyId", "enabled");

-- AddForeignKey
ALTER TABLE "CompanyModuleSetting" ADD CONSTRAINT "CompanyModuleSetting_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
