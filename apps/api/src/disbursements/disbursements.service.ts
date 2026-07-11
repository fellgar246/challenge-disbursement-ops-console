import { Injectable, Logger } from '@nestjs/common';
import {
  DecisionResponse,
  DisbursementAction,
  ERROR_CODES,
  evaluateDisbursementAction,
  GetDisbursementResponse,
  ListDisbursementsQuery,
  ListDisbursementsResponse,
  SeedDisbursementsResponse,
} from '@disbursement-ops/shared';
import { DisbursementStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.module';
import { CursorDecodeError, decodeCursor, encodeCursor } from './cursor';
import {
  mapDisbursementDetailToHttp,
  mapDisbursementToHttp,
} from './disbursement.mapper';
import { AppException } from '../common/app.exception';
import { ensureDemoData } from '../seed/ensure-demo-data';

type DecisionOutcome = 'transitioned' | 'replayed' | 'conflict';

@Injectable()
export class DisbursementsService {
  private readonly logger = new Logger(DisbursementsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async listDisbursements(query: ListDisbursementsQuery): Promise<ListDisbursementsResponse> {
    const where = this.buildWhereClause(query);

    const records = await this.prisma.disbursement.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
    });

    const hasMore = records.length > query.limit;
    const pageRecords = hasMore ? records.slice(0, query.limit) : records;
    const data = pageRecords.map(mapDisbursementToHttp);

    const lastRecord = pageRecords[pageRecords.length - 1];
    const nextCursor =
      hasMore && lastRecord !== undefined
        ? encodeCursor(lastRecord.createdAt, lastRecord.id)
        : null;

    return {
      data,
      pagination: {
        next_cursor: nextCursor,
        has_more: hasMore,
      },
    };
  }

  async getDisbursementById(id: string): Promise<GetDisbursementResponse> {
    const record = await this.prisma.disbursement.findUnique({
      where: { id },
      include: {
        auditEvents: {
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        },
      },
    });

    if (!record) {
      throw new AppException(
        ERROR_CODES.DISBURSEMENT_NOT_FOUND,
        `Disbursement ${id} was not found`,
        404,
      );
    }

    const { auditEvents, ...disbursement } = record;

    return {
      data: mapDisbursementDetailToHttp(disbursement, auditEvents),
    };
  }

  async approveDisbursement(
    id: string,
    actorId: string,
    requestId: string,
  ): Promise<DecisionResponse> {
    return this.executeDecision({
      id,
      actorId,
      action: 'approve',
      requestId,
    });
  }

  async rejectDisbursement(
    id: string,
    actorId: string,
    reason: string,
    requestId: string,
  ): Promise<DecisionResponse> {
    return this.executeDecision({
      id,
      actorId,
      action: 'reject',
      reason,
      requestId,
    });
  }

  async seedDemoData(): Promise<SeedDisbursementsResponse> {
    const result = await ensureDemoData(this.prisma);
    return { data: result };
  }

  private async executeDecision(input: {
    id: string;
    actorId: string;
    action: DisbursementAction;
    reason?: string;
    requestId: string;
  }): Promise<DecisionResponse> {
    const startedAt = Date.now();
    const targetStatus: DisbursementStatus =
      input.action === 'approve' ? DisbursementStatus.approved : DisbursementStatus.rejected;
    const decidedAt = new Date();
    const auditEventId = this.generateAuditEventId();

    let outcome: DecisionOutcome = 'transitioned';
    let statusCode = 200;

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const updateResult = await tx.disbursement.updateMany({
          where: {
            id: input.id,
            status: DisbursementStatus.pending,
          },
          data: {
            status: targetStatus,
            decidedAt,
            decidedBy: input.actorId,
            rejectReason: input.action === 'reject' ? (input.reason ?? null) : null,
          },
        });

        if (updateResult.count === 1) {
          await tx.auditEvent.create({
            data: {
              id: auditEventId,
              disbursementId: input.id,
              fromStatus: DisbursementStatus.pending,
              toStatus: targetStatus,
              actor: input.actorId,
              reason: input.action === 'reject' ? (input.reason ?? null) : null,
              createdAt: decidedAt,
            },
          });

          const updated = await tx.disbursement.findUniqueOrThrow({
            where: { id: input.id },
          });

          return {
            outcome: 'transitioned' as const,
            statusCode: 200,
            disbursement: updated,
          };
        }

        const current = await tx.disbursement.findUnique({
          where: { id: input.id },
        });

        if (!current) {
          throw new AppException(
            ERROR_CODES.DISBURSEMENT_NOT_FOUND,
            `Disbursement ${input.id} was not found`,
            404,
          );
        }

        const evaluation = evaluateDisbursementAction(current.status, input.action);
        if (evaluation === 'replay') {
          return {
            outcome: 'replayed' as const,
            statusCode: 200,
            disbursement: current,
          };
        }

        throw new AppException(
          ERROR_CODES.INVALID_STATE_TRANSITION,
          input.action === 'approve'
            ? 'Cannot approve a rejected disbursement'
            : 'Cannot reject an approved disbursement',
          409,
          {
            current_status: current.status,
            requested_action: input.action,
          },
        );
      });

      outcome = result.outcome;
      statusCode = result.statusCode;

      return {
        data: mapDisbursementToHttp(result.disbursement),
      };
    } finally {
      this.logger.log({
        requestId: input.requestId,
        disbursementId: input.id,
        actorId: input.actorId,
        action: input.action,
        outcome,
        statusCode,
        durationMs: Date.now() - startedAt,
      });
    }
  }

  private generateAuditEventId(): string {
    const suffix = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    return `aud_${suffix}`;
  }

  private buildWhereClause(query: ListDisbursementsQuery): Prisma.DisbursementWhereInput {
    const andConditions: Prisma.DisbursementWhereInput[] = [];

    if (query.status !== undefined) {
      andConditions.push({ status: query.status });
    }

    if (query.distribuidor_id !== undefined) {
      andConditions.push({ distribuidorId: query.distribuidor_id });
    }

    if (query.amount_min_cents !== undefined) {
      andConditions.push({ amountCents: { gte: query.amount_min_cents } });
    }

    if (query.amount_max_cents !== undefined) {
      andConditions.push({ amountCents: { lte: query.amount_max_cents } });
    }

    if (query.cursor !== undefined) {
      let cursorPayload;
      try {
        cursorPayload = decodeCursor(query.cursor);
      } catch (error) {
        const message =
          error instanceof CursorDecodeError ? error.message : 'Cursor is invalid';
        throw new AppException(ERROR_CODES.VALIDATION_ERROR, message, 400, {
          fields: {
            cursor: message,
          },
        });
      }

      const cursorDate = new Date(cursorPayload.created_at);
      andConditions.push({
        OR: [
          { createdAt: { lt: cursorDate } },
          {
            createdAt: cursorDate,
            id: { lt: cursorPayload.id },
          },
        ],
      });
    }

    if (andConditions.length === 0) {
      return {};
    }

    return { AND: andConditions };
  }
}
