import { Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  GetDisbursementResponse,
  ListDisbursementsQuery,
  ListDisbursementsResponse,
} from '@disbursement-ops/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.module';
import { CursorDecodeError, decodeCursor, encodeCursor } from './cursor';
import { mapDisbursementToHttp } from './disbursement.mapper';
import { AppException } from '../common/app.exception';

@Injectable()
export class DisbursementsService {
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
    });

    if (!record) {
      throw new AppException(
        ERROR_CODES.DISBURSEMENT_NOT_FOUND,
        `Disbursement ${id} was not found`,
        404,
      );
    }

    return {
      data: mapDisbursementToHttp(record),
    };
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
