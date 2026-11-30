import { Module } from '@nestjs/common';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { DeployModule } from './modules/deploy/deploy.module';
import { ConfigModule as AppConfig } from './modules/config/config.module';
import { GatewayModule } from './gateway/gateway.module';
import { AuthModule } from './modules/auth/auth.module';
import { EncryptionModule } from './modules/encryption/encryption.module';
import { IpLocationModule } from './modules/ip-location/ip-location.module';
import { CacheModule } from './modules/cache/cache.module';
import { LoggerModule } from './modules/logger/logger.module';
import { HealthModule } from './modules/health/health.module';
import { Deployment } from './entities/deployment.entity';
import { User } from './entities/user.entity';
import { ensureSqliteParent, resolveSqliteFile } from './common/utils/sqlite-path';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    ThrottlerModule.forRoot([{
      ttl: 60000, // 1 minute
      limit: 100, // 100 requests per minute
    }]),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService): TypeOrmModuleOptions => {
        const database = resolveSqliteFile(configService.get<string>('SQLITE_PATH'));
        ensureSqliteParent(database);

        return {
          type: 'sqlite',
          database,
          entities: [Deployment, User],
          synchronize: true,
          logging: configService.get('NODE_ENV') === 'development',
        };
      },
    }),
    EncryptionModule,
    CacheModule,
    AuthModule,
    IpLocationModule,
    DeployModule,
    AppConfig,
    GatewayModule,
    HealthModule,
    LoggerModule,
  ],
})
export class AppModule {}
