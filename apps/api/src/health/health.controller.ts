import { Controller, Get } from '@nestjs/common';
import { HealthResponseSchema } from '@disbursement-ops/shared';

@Controller()
export class HealthController {
  @Get('health')
  getHealth() {
    return HealthResponseSchema.parse({
      status: 'ok',
      service: 'disbursement-ops-api',
    });
  }
}
