import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UserRole } from '@language-learning-platform/shared-models';
import { RolesGuard } from './roles.guard';

function contextFor(role: UserRole): ExecutionContext {
  return {
    getHandler: () => contextFor,
    getClass: () => RolesGuard,
    switchToHttp: () => ({
      getRequest: () => ({
        user: { id: 1, email: 'user@example.com', role },
      }),
    }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  it.each<UserRole>(['STUDENT', 'TEACHER'])(
    'returns 403 when %s accesses an ADMIN route',
    (role) => {
      const reflector = {
        getAllAndOverride: jest.fn().mockReturnValue(['ADMIN']),
      } as unknown as Reflector;
      const guard = new RolesGuard(reflector);

      expect(() => guard.canActivate(contextFor(role))).toThrow(
        ForbiddenException,
      );
      try {
        guard.canActivate(contextFor(role));
      } catch (error) {
        expect(error).toMatchObject({
          response: { code: 'FORBIDDEN' },
          status: 403,
        });
      }
    },
  );

  it('allows ADMIN users on ADMIN routes', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(['ADMIN']),
    } as unknown as Reflector;

    expect(new RolesGuard(reflector).canActivate(contextFor('ADMIN'))).toBe(
      true,
    );
  });
});
