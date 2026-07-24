import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from '@language-learning-platform/api-database';
import { validateEnv } from '@language-learning-platform/api-common';
import { AuthModule, JwtAuthGuard, RolesGuard } from '@language-learning-platform/api-auth';
import { LanguagesModule } from '@language-learning-platform/api-feature-languages';
import { UsersModule } from '@language-learning-platform/api-feature-users';
import { WordsModule } from '@language-learning-platform/api-feature-words';
import { GoalsModule } from '@language-learning-platform/api-feature-goals';
import { StudyModule } from '@language-learning-platform/api-feature-study';
import { ProgressModule } from '@language-learning-platform/api-feature-progress';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    ThrottlerModule.forRoot({
      throttlers: [
        {
          ttl: Number(process.env['THROTTLE_TTL_SECONDS'] ?? 60) * 1000,
          limit: Number(process.env['THROTTLE_LIMIT'] ?? 10),
        },
      ],
    }),
    PrismaModule,
    AuthModule,
    UsersModule,
    LanguagesModule,
    WordsModule,
    GoalsModule,
    StudyModule,
    ProgressModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
