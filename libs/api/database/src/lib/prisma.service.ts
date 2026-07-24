import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '@language-learning-platform/prisma-client';

/**
 * Prisma 7 has no bundled query engine; MySQL access goes through the
 * `@prisma/adapter-mariadb` driver adapter (see docs/architecture.md §3.1).
 * The adapter must be constructed before Nest's DI container exists, so
 * connection settings are read directly from `process.env` here rather than
 * via `ConfigService`.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super({
      adapter: new PrismaMariaDb({
        host: process.env['DATABASE_HOST'] ?? 'localhost',
        port: Number(process.env['DATABASE_PORT'] ?? 3306),
        user: process.env['DATABASE_USER'] ?? '',
        password: process.env['DATABASE_PASSWORD'] ?? '',
        database: process.env['DATABASE_NAME'] ?? '',
        connectionLimit: Number(process.env['DATABASE_CONNECTION_LIMIT'] ?? 5),
      }),
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
    this.logger.log('Connected to MySQL');
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
