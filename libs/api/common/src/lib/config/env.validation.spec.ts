import { validateEnv } from './env.validation';

function validBaseEnv(): Record<string, unknown> {
  return {
    NODE_ENV: 'test',
    DATABASE_HOST: 'localhost',
    DATABASE_PORT: '3306',
    DATABASE_USER: 'llp_app',
    DATABASE_PASSWORD: 'password',
    DATABASE_NAME: 'language_learning_platform',
    JWT_ACCESS_SECRET: 'a'.repeat(32),
    JWT_REFRESH_SECRET: 'b'.repeat(32),
    JWT_ACCESS_EXPIRES_IN: '15m',
    JWT_REFRESH_EXPIRES_IN: '7d',
    REFRESH_TOKEN_COOKIE_NAME: 'refresh_token',
    COOKIE_SECRET: 'c'.repeat(32),
    ARGON2_MEMORY_COST: '19456',
    ARGON2_TIME_COST: '2',
    ARGON2_PARALLELISM: '1',
    ACCOUNT_LOCKOUT_THRESHOLD: '5',
    ACCOUNT_LOCKOUT_MINUTES: '15',
    THROTTLE_TTL_SECONDS: '60',
    THROTTLE_LIMIT: '10',
    API_PORT: '3000',
    WEB_ORIGIN: 'http://localhost:4200',
  };
}

describe('validateEnv', () => {
  it('accepts a fully populated, well-typed environment', () => {
    const result = validateEnv(validBaseEnv());
    expect(result.NODE_ENV).toBe('test');
    expect(result.API_PORT).toBe(3000);
    expect(result.DATABASE_PORT).toBe(3306);
  });

  it('rejects an invalid NODE_ENV value', () => {
    const env = { ...validBaseEnv(), NODE_ENV: 'staging' };
    expect(() => validateEnv(env)).toThrow(/Invalid environment configuration/);
  });

  it('rejects a JWT secret that is too short', () => {
    const env = { ...validBaseEnv(), JWT_ACCESS_SECRET: 'short' };
    expect(() => validateEnv(env)).toThrow(/Invalid environment configuration/);
  });

  it('rejects a missing required variable', () => {
    const env = validBaseEnv();
    delete (env as Record<string, unknown>)['DATABASE_HOST'];
    expect(() => validateEnv(env)).toThrow(/Invalid environment configuration/);
  });

  it('rejects a non-numeric port', () => {
    const env = { ...validBaseEnv(), API_PORT: 'not-a-number' };
    expect(() => validateEnv(env)).toThrow(/Invalid environment configuration/);
  });
});
