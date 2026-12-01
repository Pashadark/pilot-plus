CREATE TABLE "CompanyModuleRating" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "key" VARCHAR(64) NOT NULL,
    "score" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "CompanyModuleRating_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CompanyModuleRating_score_check" CHECK ("score" BETWEEN 1 AND 5)
);

CREATE UNIQUE INDEX "CompanyModuleRating_companyId_userId_key_key"
ON "CompanyModuleRating"("companyId", "userId", "key");

CREATE INDEX "CompanyModuleRating_companyId_key_idx"
ON "CompanyModuleRating"("companyId", "key");

ALTER TABLE "CompanyModuleRating"
ADD CONSTRAINT "CompanyModuleRating_companyId_fkey"
FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CompanyModuleRating"
ADD CONSTRAINT "CompanyModuleRating_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
