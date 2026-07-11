-- CreateEnum
CREATE TYPE "DisbursementStatus" AS ENUM ('pending', 'approved', 'rejected');

-- CreateTable
CREATE TABLE "disbursements" (
    "id" TEXT NOT NULL,
    "tendero_id" TEXT NOT NULL,
    "distribuidor_id" TEXT NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "status" "DisbursementStatus" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decided_at" TIMESTAMP(3),
    "decided_by" TEXT,
    "reject_reason" TEXT,

    CONSTRAINT "disbursements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_events" (
    "id" TEXT NOT NULL,
    "disbursement_id" TEXT NOT NULL,
    "from_status" "DisbursementStatus" NOT NULL,
    "to_status" "DisbursementStatus" NOT NULL,
    "actor" TEXT NOT NULL,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "disbursements_status_created_id_idx" ON "disbursements"("status", "created_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "disbursements_distribuidor_id_idx" ON "disbursements"("distribuidor_id");

-- CreateIndex
CREATE INDEX "disbursements_amount_cents_idx" ON "disbursements"("amount_cents");

-- CreateIndex
CREATE UNIQUE INDEX "audit_events_disbursement_terminal_unique" ON "audit_events"("disbursement_id", "to_status");

-- CreateIndex
CREATE INDEX "audit_events_disbursement_created_idx" ON "audit_events"("disbursement_id", "created_at");

-- AddForeignKey
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_disbursement_id_fkey" FOREIGN KEY ("disbursement_id") REFERENCES "disbursements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Manual constraints (see specs/03-data-model.md)
ALTER TABLE "disbursements"
  ADD CONSTRAINT "disbursements_amount_cents_positive" CHECK ("amount_cents" > 0),
  ADD CONSTRAINT "disbursements_currency_format" CHECK ("currency" ~ '^[A-Z]{3}$'),
  ADD CONSTRAINT "disbursements_pending_decision_fields" CHECK (
    ("status" = 'pending' AND "decided_at" IS NULL AND "decided_by" IS NULL AND "reject_reason" IS NULL)
    OR ("status" <> 'pending')
  ),
  ADD CONSTRAINT "disbursements_approved_decision_fields" CHECK (
    ("status" <> 'approved')
    OR ("decided_at" IS NOT NULL AND "decided_by" IS NOT NULL AND "reject_reason" IS NULL)
  ),
  ADD CONSTRAINT "disbursements_rejected_decision_fields" CHECK (
    ("status" <> 'rejected')
    OR ("decided_at" IS NOT NULL AND "decided_by" IS NOT NULL AND "reject_reason" IS NOT NULL)
  );

ALTER TABLE "audit_events"
  ADD CONSTRAINT "audit_events_valid_transition" CHECK (
    "from_status" = 'pending' AND "to_status" IN ('approved', 'rejected')
  ),
  ADD CONSTRAINT "audit_events_terminal_to_status" CHECK ("to_status" IN ('approved', 'rejected'));
