import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller';
import { PrismaModule } from './prisma/prisma.module';
import { DisbursementsModule } from './disbursements/disbursements.module';

@Module({
  imports: [PrismaModule, DisbursementsModule],
  controllers: [HealthController],
})
export class AppModule {}
