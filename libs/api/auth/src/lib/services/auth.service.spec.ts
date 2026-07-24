import { PrismaService } from '@language-learning-platform/api-database';
import { AuthService } from './auth.service';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';

describe('AuthService', () => {
  it('registers new users as students with a primary role membership', async () => {
    const createdAt = new Date('2026-07-24T00:00:00.000Z');
    const findFirst = jest.fn().mockResolvedValue(null);
    const create = jest.fn().mockResolvedValue({
      id: 12,
      username: 'learner',
      email: 'learner@example.com',
      passwordHash: 'hash',
      displayName: 'Learner',
      nativeLanguageId: null,
      role: 'STUDENT',
      emailVerifiedAt: null,
      passwordChangedAt: null,
      lastLoginAt: null,
      failedLoginAttempts: 0,
      lockedUntil: null,
      isActive: true,
      createdAt,
      updatedAt: createdAt,
    });
    const prisma = {
      user: { findFirst, create },
    } as unknown as PrismaService;
    const passwordService = {
      hash: jest.fn().mockResolvedValue('hash'),
    } as unknown as PasswordService;
    const tokenService = {} as TokenService;
    const service = new AuthService(prisma, passwordService, tokenService);

    const result = await service.register({
      username: 'learner',
      email: 'LEARNER@example.com',
      password: 'StrongPassword1!',
      displayName: 'Learner',
    });

    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: 'learner@example.com',
        roleMemberships: {
          create: {
            role: 'STUDENT',
            isPrimary: true,
          },
        },
      }),
    });
    expect(result.role).toBe('STUDENT');
  });

  it.each(['STUDENT', 'TEACHER', 'ADMIN'] as const)(
    'logs in an active %s account and preserves its database role',
    async (role) => {
      const createdAt = new Date('2026-07-24T00:00:00.000Z');
      const user = {
        id: 12,
        username: role.toLowerCase(),
        email: `${role.toLowerCase()}@example.com`,
        passwordHash: 'hash',
        displayName: role,
        nativeLanguageId: null,
        role,
        emailVerifiedAt: null,
        passwordChangedAt: null,
        lastLoginAt: null,
        failedLoginAttempts: 0,
        lockedUntil: null,
        isActive: true,
        createdAt,
        updatedAt: createdAt,
      };
      const prisma = {
        user: {
          findUnique: jest.fn().mockResolvedValue(user),
          update: jest.fn().mockResolvedValue(user),
        },
      } as unknown as PrismaService;
      const passwordService = {
        verify: jest.fn().mockResolvedValue(true),
      } as unknown as PasswordService;
      const tokenService = {
        signAccessToken: jest.fn().mockReturnValue('access-token'),
        issueRefreshToken: jest.fn().mockResolvedValue({
          rawToken: 'refresh-token',
          expiresAt: new Date('2026-08-24T00:00:00.000Z'),
        }),
      } as unknown as TokenService;
      const service = new AuthService(prisma, passwordService, tokenService);

      const result = await service.login(user.email, 'password', {});

      expect(result.user.role).toBe(role);
      expect(tokenService.signAccessToken).toHaveBeenCalledWith(user);
    },
  );
});
