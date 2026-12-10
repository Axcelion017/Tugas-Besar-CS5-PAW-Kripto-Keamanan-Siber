-- CreateEnum
CREATE TYPE "ReferralUrgency" AS ENUM ('RUTIN', 'MENDESAK', 'GAWAT_DARURAT');

-- CreateEnum
CREATE TYPE "ReferralStatus" AS ENUM ('ISSUED', 'ACCEPTED', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "referrals" (
    "id" VARCHAR(36) NOT NULL,
    "patient_id" VARCHAR(32) NOT NULL,
    "issued_by_doctor_id" VARCHAR(32),
    "source_faskes_id" VARCHAR(32) NOT NULL,
    "target_faskes_id" VARCHAR(32) NOT NULL,
    "target_specialty" VARCHAR(100) NOT NULL,
    "urgency" "ReferralUrgency" NOT NULL DEFAULT 'MENDESAK',
    "clinical_summary" TEXT NOT NULL,
    "diagnosis_icd10" VARCHAR(20),
    "status" "ReferralStatus" NOT NULL DEFAULT 'ISSUED',
    "access_grant_id" VARCHAR(32),
    "receiving_appointment_id" VARCHAR(32),
    "notes" TEXT,
    "valid_until" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "referrals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "referrals_patient_id_status_idx" ON "referrals"("patient_id", "status");

-- CreateIndex
CREATE INDEX "referrals_target_faskes_id_status_idx" ON "referrals"("target_faskes_id", "status");

-- CreateIndex
CREATE INDEX "referrals_source_faskes_id_status_idx" ON "referrals"("source_faskes_id", "status");

-- AddForeignKey
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_issued_by_doctor_id_fkey" FOREIGN KEY ("issued_by_doctor_id") REFERENCES "doctors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_source_faskes_id_fkey" FOREIGN KEY ("source_faskes_id") REFERENCES "faskes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_target_faskes_id_fkey" FOREIGN KEY ("target_faskes_id") REFERENCES "faskes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
