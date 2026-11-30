import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/public.decorator';
import {
  HealthCheck,
  HealthCheckResult,
  HealthCheckService,
  MemoryHealthIndicator,
  DiskHealthIndicator,
} from '@nestjs/terminus';
import { DbHealthIndicator } from './db-health.indicator';

@Controller('health')
@Public()
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private memory: MemoryHealthIndicator,
    private disk: DiskHealthIndicator,
    private dbHealth: DbHealthIndicator,
  ) {}

  @Get()
  @HealthCheck()
  healthCheck(): Promise<HealthCheckResult> {
    const diskPath = process.platform === 'win32'
      ? (process.env.SystemDrive || 'C:') + '\\'
      : '/';

    return this.health.check([
      () => this.dbHealth.isHealthy('database'),
      () => this.memory.checkHeap('memory_heap', 1024 * 1024 * 1024),
      () => this.memory.checkRSS('memory_rss', 1024 * 1024 * 1024 * 1.5),
      () => this.disk.checkStorage('storage', { path: diskPath, thresholdPercent: 90 }),
    ]);
  }

  @Get('simple')
  simpleHealthCheck(): { status: string; timestamp: string } {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }
}
