import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { HealthIndicator, HealthIndicatorResult } from '@nestjs/terminus';

@Injectable()
export class DbHealthIndicator extends HealthIndicator {
  constructor(@InjectDataSource() private dataSource: DataSource) {
    super();
  }

  async isHealthy(key: string): Promise<HealthIndicatorResult> {
    try {
      await this.dataSource.query('SELECT 1');

      return this.getStatus(key, true, {
        message: 'Database connection is healthy',
        type: this.dataSource.options.type,
      });
    } catch (error) {
      return this.getStatus(key, false, {
        message: 'Database connection failed',
        error: error.message,
      });
    }
  }
}
