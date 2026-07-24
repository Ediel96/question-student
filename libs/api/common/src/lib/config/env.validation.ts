import { plainToInstance } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

export class EnvironmentVariables {
  @IsIn(['development', 'test', 'production'])
  NODE_ENV!: string;

  @IsString()
  DATABASE_HOST!: string;

  @IsInt()
  DATABASE_PORT!: number;

  @IsString()
  DATABASE_USER!: string;

  @IsString()
  DATABASE_PASSWORD!: string;

  @IsString()
  DATABASE_NAME!: string;

  @IsString()
  @MinLength(16)
  JWT_ACCESS_SECRET!: string;

  @IsString()
  @MinLength(16)
  JWT_REFRESH_SECRET!: string;

  @IsString()
  JWT_ACCESS_EXPIRES_IN!: string;

  @IsString()
  JWT_REFRESH_EXPIRES_IN!: string;

  @IsString()
  REFRESH_TOKEN_COOKIE_NAME!: string;

  @IsString()
  @MinLength(16)
  COOKIE_SECRET!: string;

  @IsInt()
  @Min(1)
  ARGON2_MEMORY_COST!: number;

  @IsInt()
  @Min(1)
  ARGON2_TIME_COST!: number;

  @IsInt()
  @Min(1)
  ARGON2_PARALLELISM!: number;

  @IsInt()
  @Min(1)
  ACCOUNT_LOCKOUT_THRESHOLD!: number;

  @IsInt()
  @Min(1)
  ACCOUNT_LOCKOUT_MINUTES!: number;

  @IsInt()
  @Min(1)
  THROTTLE_TTL_SECONDS!: number;

  @IsInt()
  @Min(1)
  THROTTLE_LIMIT!: number;

  @IsInt()
  @Min(1)
  @Max(65535)
  API_PORT!: number;

  @IsString()
  WEB_ORIGIN!: string;

  @IsOptional()
  @IsString()
  SEED_USER_EMAIL?: string;

  @IsOptional()
  @IsString()
  SEED_USER_PASSWORD?: string;
}

export function validateEnv(config: Record<string, unknown>): EnvironmentVariables {
  const validatedConfig = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  if (errors.length > 0) {
    const messages = errors
      .map((error) => Object.values(error.constraints ?? {}).join(', '))
      .join('; ');
    throw new Error(`Invalid environment configuration: ${messages}`);
  }

  return validatedConfig;
}
