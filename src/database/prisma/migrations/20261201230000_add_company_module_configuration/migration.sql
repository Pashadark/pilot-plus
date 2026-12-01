ALTER TABLE "CompanyModuleSetting"
ADD COLUMN "configuration" JSONB NOT NULL DEFAULT '{}'::jsonb;
