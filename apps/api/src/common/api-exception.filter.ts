import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { ApiErrorSchema, ERROR_CODES } from '@disbursement-ops/shared';
import { AppException } from './app.exception';
import { getRequestId } from './request-id';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const requestId = getRequestId(ctx.getRequest());

    if (exception instanceof AppException) {
      const body = ApiErrorSchema.parse({
        error: {
          code: exception.code,
          message: exception.message,
          details: exception.details,
          request_id: requestId,
        },
      });

      response.status(exception.getStatus()).setHeader('X-Request-Id', requestId).json(body);
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      const message =
        typeof exceptionResponse === 'string'
          ? exceptionResponse
          : typeof exceptionResponse === 'object' &&
              exceptionResponse !== null &&
              'message' in exceptionResponse
            ? String((exceptionResponse as { message: unknown }).message)
            : 'Request failed';

      const body = ApiErrorSchema.parse({
        error: {
          code: ERROR_CODES.VALIDATION_ERROR,
          message,
          details: null,
          request_id: requestId,
        },
      });

      response.status(status).setHeader('X-Request-Id', requestId).json(body);
      return;
    }

    this.logger.error('Unhandled exception', {
      requestId,
      error: exception instanceof Error ? exception.message : String(exception),
      stack: exception instanceof Error ? exception.stack : undefined,
    });

    const body = ApiErrorSchema.parse({
      error: {
        code: ERROR_CODES.INTERNAL_ERROR,
        message: 'An unexpected error occurred',
        details: null,
        request_id: requestId,
      },
    });

    response
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .setHeader('X-Request-Id', requestId)
      .json(body);
  }
}
