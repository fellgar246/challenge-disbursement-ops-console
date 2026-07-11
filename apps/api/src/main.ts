import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  const frontendOrigin = process.env['FRONTEND_ORIGIN'] ?? 'http://localhost:3000';
  app.enableCors({
    origin: frontendOrigin,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Actor-Id'],
  });

  const port = Number(process.env['PORT'] ?? 3001);
  await app.listen(port);
}

void bootstrap();
