import { z } from 'zod';

export const DisbursementStatusSchema = z.enum(['pending', 'approved', 'rejected']);
export type DisbursementStatus = z.infer<typeof DisbursementStatusSchema>;

export const DisbursementActionSchema = z.enum(['approve', 'reject']);
export type DisbursementAction = z.infer<typeof DisbursementActionSchema>;

export const CurrencyCodeSchema = z
  .string()
  .regex(/^[A-Z]{3}$/, 'Currency must be a three-letter uppercase code');
export type CurrencyCode = z.infer<typeof CurrencyCodeSchema>;

export const ActorIdSchema = z
  .string()
  .transform((value) => value.trim())
  .pipe(
    z
      .string()
      .min(1, 'Actor id must not be empty')
      .max(100, 'Actor id must not exceed 100 characters')
      .refine(
        (value) => ![...value].some((char) => {
          const code = char.charCodeAt(0);
          return code <= 0x1f || code === 0x7f;
        }),
        'Actor id contains invalid characters',
      )
      .refine((value) => !/[<>"'`;]/.test(value), 'Actor id contains unsafe characters'),
  );
export type ActorId = z.infer<typeof ActorIdSchema>;

export const DisbursementSchema = z.object({
  id: z.string(),
  tendero_id: z.string(),
  distribuidor_id: z.string(),
  amount_cents: z.number().int().positive(),
  currency: CurrencyCodeSchema,
  status: DisbursementStatusSchema,
  created_at: z.string().datetime(),
  decided_at: z.string().datetime().nullable(),
  decided_by: z.string().nullable(),
  reject_reason: z.string().nullable(),
});
export type Disbursement = z.infer<typeof DisbursementSchema>;

export const AuditEventSchema = z.object({
  id: z.string(),
  disbursement_id: z.string(),
  from_status: DisbursementStatusSchema,
  to_status: DisbursementStatusSchema,
  actor_id: z.string(),
  created_at: z.string().datetime(),
  reason: z.string().nullable(),
});
export type AuditEvent = z.infer<typeof AuditEventSchema>;

export const DisbursementDetailSchema = DisbursementSchema.extend({
  audit_log: z.array(AuditEventSchema),
});
export type DisbursementDetail = z.infer<typeof DisbursementDetailSchema>;

export const PaginationSchema = z.object({
  next_cursor: z.string().nullable(),
  has_more: z.boolean(),
});
export type Pagination = z.infer<typeof PaginationSchema>;

export const ListDisbursementsResponseSchema = z.object({
  data: z.array(DisbursementSchema),
  pagination: PaginationSchema,
});
export type ListDisbursementsResponse = z.infer<typeof ListDisbursementsResponseSchema>;

export const GetDisbursementResponseSchema = z.object({
  data: DisbursementDetailSchema,
});
export type GetDisbursementResponse = z.infer<typeof GetDisbursementResponseSchema>;

export const DecisionResponseSchema = z.object({
  data: DisbursementSchema,
});
export type DecisionResponse = z.infer<typeof DecisionResponseSchema>;

export const RejectDisbursementBodySchema = z.object({
  reason: z
    .string()
    .transform((value) => value.trim())
    .pipe(z.string().min(3).max(500)),
});
export type RejectDisbursementBody = z.infer<typeof RejectDisbursementBodySchema>;

export const SeedDisbursementsResponseSchema = z.object({
  data: z.object({
    created_disbursements: z.number().int().min(0),
    created_audit_events: z.number().int().min(0),
    total_demo_disbursements: z.number().int().min(0),
    total_demo_audit_events: z.number().int().min(0),
  }),
});
export type SeedDisbursementsResponse = z.infer<typeof SeedDisbursementsResponseSchema>;

export const ApiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().nullable(),
    request_id: z.string(),
  }),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.literal('disbursement-ops-api'),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  DISBURSEMENT_NOT_FOUND: 'DISBURSEMENT_NOT_FOUND',
  INVALID_STATE_TRANSITION: 'INVALID_STATE_TRANSITION',
  ROUTE_NOT_AVAILABLE: 'ROUTE_NOT_AVAILABLE',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;
