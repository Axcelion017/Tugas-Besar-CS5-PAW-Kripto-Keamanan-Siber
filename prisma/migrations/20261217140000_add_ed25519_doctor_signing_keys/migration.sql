-- CreateEnum
CREATE TYPE "SigningKeyStatus" AS ENUM ('ACTIVE', 'ROTATED', 'REVOKED', 'COMPROMISED');

-- AlterEnum
ALTER TYPE "AuditAction" ADD VALUE 'KEY_GENERATED';
ALTER TYPE "AuditAction" ADD VALUE 'KEY_ROTATED';
ALTER TYPE "AuditAction" ADD VALUE 'KEY_REVOKED';
ALTER TYPE "AuditAction" ADD VALUE 'SIGNATURE_VERIFIED';
ALTER TYPE "AuditAction" ADD VALUE 'SIGNATURE_INVALID';

-- CreateTable
CREATE TABLE "doctor_signing_keys" (
    "id" VARCHAR(36) NOT NULL,
    "doctor_id" VARCHAR(32) NOT NULL,
    "algorithm" VARCHAR(20) NOT NULL DEFAULT 'Ed25519',
    "public_key_pem" TEXT NOT NULL,
    "fingerprint_sha256" CHAR(64) NOT NULL,
    "encrypted_private_key_hex" TEXT NOT NULL,
    "private_key_iv_hex" CHAR(24) NOT NULL,
    "status" "SigningKeyStatus" NOT NULL DEFAULT 'ACTIVE',
    "version" INTEGER NOT NULL DEFAULT 1,
    "rotated_at" TIMESTAMPTZ,
    "revoked_at" TIMESTAMPTZ,
    "compromised_at" TIMESTAMPTZ,
    "revoke_reason" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "doctor_signing_keys_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "medical_records"
ADD COLUMN "signature_hex" VARCHAR(128),
ADD COLUMN "signing_key_id" VARCHAR(36),
ADD COLUMN "signed_at" TIMESTAMPTZ,
ADD COLUMN "signature_algorithm" VARCHAR(20);

-- AlterTable
ALTER TABLE "referrals"
ADD COLUMN "signature_hex" VARCHAR(128),
ADD COLUMN "signing_key_id" VARCHAR(36),
ADD COLUMN "signed_at" TIMESTAMPTZ,
ADD COLUMN "signature_algorithm" VARCHAR(20);

-- CreateIndex
CREATE UNIQUE INDEX "doctor_signing_keys_fingerprint_sha256_key" ON "doctor_signing_keys"("fingerprint_sha256");

-- CreateIndex
CREATE INDEX "doctor_signing_keys_doctor_id_status_idx" ON "doctor_signing_keys"("doctor_id", "status");

-- CreateIndex
CREATE INDEX "medical_records_signing_key_id_idx" ON "medical_records"("signing_key_id");

-- CreateIndex
CREATE INDEX "referrals_signing_key_id_idx" ON "referrals"("signing_key_id");

-- AddForeignKey
ALTER TABLE "doctor_signing_keys" ADD CONSTRAINT "doctor_signing_keys_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medical_records" ADD CONSTRAINT "medical_records_signing_key_id_fkey" FOREIGN KEY ("signing_key_id") REFERENCES "doctor_signing_keys"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_signing_key_id_fkey" FOREIGN KEY ("signing_key_id") REFERENCES "doctor_signing_keys"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
