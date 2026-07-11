import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ApiExceptionFilter } from './common/api-exception.filter';
import { RequestLoggingInterceptor } from './common/request-logging.interceptor';
import { requestIdMiddleware } from './common/request-id';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  app.use(requestIdMiddleware);
  app.useGlobalFilters(new ApiExceptionFilter());
  app.useGlobalInterceptors(new RequestLoggingInterceptor());

  const frontendOrigin = process.env['FRONTEND_ORIGIN'] ?? 'http://localhost:3000';
  app.enableCors({
    origin: frontendOrigin,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Actor-Id', 'X-Request-Id'],
    exposedHeaders: ['X-Request-Id'],
  });

  const port = Number(process.env['PORT'] ?? 3001);
  await app.listen(port, '0.0.0.0');
}

void bootstrap();
