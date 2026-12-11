-- Bersihkan sesi ephemeral lama & referensi sementara authUser sebelum penyatuan skema
DELETE FROM "sessions";
UPDATE "faskes" SET "pemilik_id" = NULL;

-- DropForeignKey
ALTER TABLE "authAccount" DROP CONSTRAINT "authAccount_userId_fkey";

-- DropForeignKey
ALTER TABLE "authSession" DROP CONSTRAINT "authSession_userId_fkey";

-- DropForeignKey
ALTER TABLE "faskes" DROP CONSTRAINT "faskes_pemilik_id_fkey";

-- DropIndex
DROP INDEX "sessions_user_id_is_revoked_idx";

-- AlterTable
ALTER TABLE "faskes" ALTER COLUMN "pemilik_id" SET DATA TYPE VARCHAR(36);

-- AlterTable
ALTER TABLE "sessions" DROP CONSTRAINT "sessions_pkey",
DROP COLUMN "is_revoked",
DROP COLUMN "payload",
DROP COLUMN "role",
ADD COLUMN     "id" TEXT NOT NULL,
ADD COLUMN     "ip_address" VARCHAR(64),
ADD COLUMN     "updated_at" TIMESTAMPTZ NOT NULL,
ADD COLUMN     "user_agent" TEXT,
ALTER COLUMN "token" SET DATA TYPE TEXT,
ADD CONSTRAINT "sessions_pkey" PRIMARY KEY ("id");

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "email_verified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "image" VARCHAR(255),
ADD COLUMN     "name" VARCHAR(120) NOT NULL DEFAULT '',
ALTER COLUMN "username" DROP NOT NULL,
ALTER COLUMN "password_hash" DROP NOT NULL,
ALTER COLUMN "role" SET DEFAULT 'pasien';

-- DropTable
DROP TABLE "authAccount";

-- DropTable
DROP TABLE "authSession";

-- DropTable
DROP TABLE "authUser";

-- DropTable
DROP TABLE "authVerification";

-- CreateTable
CREATE TABLE "accounts" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "provider_id" TEXT NOT NULL,
    "user_id" VARCHAR(36) NOT NULL,
    "access_token" TEXT,
    "refresh_token" TEXT,
    "id_token" TEXT,
    "access_token_expires_at" TIMESTAMPTZ,
    "refresh_token_expires_at" TIMESTAMPTZ,
    "scope" TEXT,
    "password" VARCHAR(255),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verifications" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "verifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "accounts_user_id_idx" ON "accounts"("user_id");

-- CreateIndex
CREATE INDEX "verifications_identifier_idx" ON "verifications"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_key" ON "sessions"("token");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- AddForeignKey
ALTER TABLE "faskes" ADD CONSTRAINT "faskes_pemilik_id_fkey" FOREIGN KEY ("pemilik_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Migrasikan kredensial Bcrypt existing dari users.password_hash ke accounts Better Auth
INSERT INTO "accounts" ("id", "account_id", "provider_id", "user_id", "password", "created_at", "updated_at")
SELECT 'acc-cred-' || "id", "id", 'credential', "id", "password_hash", NOW(), NOW()
FROM "users"
WHERE "password_hash" IS NOT NULL;
