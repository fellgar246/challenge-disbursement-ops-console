import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import {
  DecisionResponseSchema,
  ERROR_CODES,
  GetDisbursementResponseSchema,
  ListDisbursementsResponseSchema,
  parseActorIdHeader,
  parseDisbursementIdParam,
  parseListDisbursementsQuery,
  parseRejectDisbursementBody,
  SeedDisbursementsResponseSchema,
} from '@disbursement-ops/shared';
import { DisbursementsService } from './disbursements.service';
import { AppException } from '../common/app.exception';
import { getRequestId } from '../common/request-id';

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

  @Post('seed')
  @HttpCode(200)
  async seedDisbursements() {
    if (process.env['NODE_ENV'] === 'production') {
      throw new AppException(
        ERROR_CODES.ROUTE_NOT_AVAILABLE,
        'Seed endpoint is not available in production',
        404,
      );
    }

    const response = await this.disbursementsService.seedDemoData();
    return SeedDisbursementsResponseSchema.parse(response);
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

  @Post(':id/approve')
  @HttpCode(200)
  async approveDisbursement(
    @Param('id') id: string,
    @Headers('x-actor-id') actorHeader: string | string[] | undefined,
    @Req() request: Request,
  ) {
    const parsedId = parseDisbursementIdParam(id);
    if (!parsedId.success) {
      throw new AppException(
        ERROR_CODES.VALIDATION_ERROR,
        parsedId.message,
        400,
        { fields: parsedId.fields },
      );
    }

    const parsedActor = parseActorIdHeader(actorHeader);
    if (!parsedActor.success) {
      throw new AppException(
        ERROR_CODES.VALIDATION_ERROR,
        parsedActor.message,
        400,
        { fields: parsedActor.fields },
      );
    }

    const response = await this.disbursementsService.approveDisbursement(
      parsedId.data,
      parsedActor.data,
      getRequestId(request),
    );
    return DecisionResponseSchema.parse(response);
  }

  @Post(':id/reject')
  @HttpCode(200)
  async rejectDisbursement(
    @Param('id') id: string,
    @Headers('x-actor-id') actorHeader: string | string[] | undefined,
    @Body() body: unknown,
    @Req() request: Request,
  ) {
    const parsedId = parseDisbursementIdParam(id);
    if (!parsedId.success) {
      throw new AppException(
        ERROR_CODES.VALIDATION_ERROR,
        parsedId.message,
        400,
        { fields: parsedId.fields },
      );
    }

    const parsedActor = parseActorIdHeader(actorHeader);
    if (!parsedActor.success) {
      throw new AppException(
        ERROR_CODES.VALIDATION_ERROR,
        parsedActor.message,
        400,
        { fields: parsedActor.fields },
      );
    }

    const parsedBody = parseRejectDisbursementBody(body);
    if (!parsedBody.success) {
      throw new AppException(
        ERROR_CODES.VALIDATION_ERROR,
        parsedBody.message,
        400,
        { fields: parsedBody.fields },
      );
    }

    const response = await this.disbursementsService.rejectDisbursement(
      parsedId.data,
      parsedActor.data,
      parsedBody.data.reason,
      getRequestId(request),
    );
    return DecisionResponseSchema.parse(response);
  }
}
