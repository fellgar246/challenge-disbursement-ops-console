import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  GetDisbursementResponseSchema,
  ListDisbursementsResponseSchema,
  parseDisbursementIdParam,
  parseListDisbursementsQuery,
} from '@disbursement-ops/shared';
import { DisbursementsService } from './disbursements.service';
import { AppException } from '../common/app.exception';
import { ERROR_CODES } from '@disbursement-ops/shared';

@Controller('v1/disbursements')
export class DisbursementsController {
  constructor(private readonly disbursementsService: DisbursementsService) {}

  @Get()
  async listDisbursements(@Query() rawQuery: Record<string, unknown>) {
    const parsedQuery = parseListDisbursementsQuery(rawQuery);
    if (!parsedQuery.success) {
      throw new AppException(
        ERROR_CODES.VALIDATION_ERROR,
        parsedQuery.message,
        400,
        { fields: parsedQuery.fields },
      );
    }

    const response = await this.disbursementsService.listDisbursements(parsedQuery.data);
    return ListDisbursementsResponseSchema.parse(response);
  }

  @Get(':id')
  async getDisbursement(@Param('id') id: string) {
    const parsedId = parseDisbursementIdParam(id);
    if (!parsedId.success) {
      throw new AppException(
        ERROR_CODES.VALIDATION_ERROR,
        parsedId.message,
        400,
        { fields: parsedId.fields },
      );
    }

    const response = await this.disbursementsService.getDisbursementById(parsedId.data);
    return GetDisbursementResponseSchema.parse(response);
  }
}
