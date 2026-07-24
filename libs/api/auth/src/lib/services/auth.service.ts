import { randomBytes, createHash } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { UserProfile } from '@language-learning-platform/shared-models';
import { PrismaService, User } from '@language-learning-platform/api-database';
import { RegisterDto } from '../dto/register.dto';
import { PasswordService } from './password.service';
import { RefreshMetadata, TokenService } from './token.service';

const GENERIC_LOGIN_ERROR = {
  code: 'INVALID_CREDENTIALS',
  message: 'Invalid email or password.',
};

export function toUserProfile(user: User): UserProfile {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    displayName: user.displayName,
    nativeLanguageId: user.nativeLanguageId,
    role: user.role,
    emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
  };
}

@Injectable()
export class AuthService {
  private readonly lockoutThreshold = Number(
    process.env['ACCOUNT_LOCKOUT_THRESHOLD'] ?? 5,
  );
  private readonly lockoutMinutes = Number(
    process.env['ACCOUNT_LOCKOUT_MINUTES'] ?? 15,
  );

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
  ) {}

  async register(dto: RegisterDto): Promise<UserProfile> {
    const email = dto.email.toLowerCase().trim();

    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email }, { username: dto.username }] },
      select: { email: true, username: true },
    });
    if (existing) {
      const field = existing.email === email ? 'email' : 'username';
      throw new ConflictException({
        code: field === 'email' ? 'EMAIL_TAKEN' : 'USERNAME_TAKEN',
        message: `This ${field} is already registered.`,
      });
    }

    const passwordHash = await this.passwordService.hash(dto.password);
    const user = await this.prisma.user.create({
      data: {
        username: dto.username,
        email,
        passwordHash,
        displayName: dto.displayName ?? dto.username,
        nativeLanguageId: dto.nativeLanguageId,
        roleMemberships: {
          create: {
            role: 'STUDENT',
            isPrimary: true,
          },
        },
      },
    });

    return toUserProfile(user);
  }

  async login(
    email: string,
    password: string,
    metadata: RefreshMetadata,
  ): Promise<{
    accessToken: string;
    refreshToken: string;
    refreshExpiresAt: Date;
    user: UserProfile;
  }> {
    const normalizedEmail = email.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new UnauthorizedException({
        code: 'ACCOUNT_LOCKED',
        message:
          'This account is temporarily locked due to too many failed login attempts.',
      });
    }

    const passwordValid = await this.passwordService.verify(
      user.passwordHash,
      password,
    );
    if (!passwordValid) {
      await this.registerFailedLogin(user);
      throw new UnauthorizedException(GENERIC_LOGIN_ERROR);
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    const accessToken = this.tokenService.signAccessToken(user);
    const issued = await this.tokenService.issueRefreshToken(user.id, metadata);

    return {
      accessToken,
      refreshToken: issued.raw,
      refreshExpiresAt: issued.expiresAt,
      user: toUserProfile(user),
    };
  }

  private async registerFailedLogin(user: User): Promise<void> {
    const attempts = user.failedLoginAttempts + 1;
    const shouldLock = attempts >= this.lockoutThreshold;
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: attempts,
        lockedUntil: shouldLock
          ? new Date(Date.now() + this.lockoutMinutes * 60 * 1000)
          : user.lockedUntil,
      },
    });
  }

  async refresh(
    rawRefreshToken: string,
    metadata: RefreshMetadata,
  ): Promise<{
    accessToken: string;
    refreshToken: string;
    refreshExpiresAt: Date;
    user: UserProfile;
  }> {
    const { user, issued } = await this.tokenService.rotateRefreshToken(
      rawRefreshToken,
      metadata,
    );
    const accessToken = this.tokenService.signAccessToken(user);
    return {
      accessToken,
      refreshToken: issued.raw,
      refreshExpiresAt: issued.expiresAt,
      user: toUserProfile(user),
    };
  }

  async logout(rawRefreshToken: string): Promise<void> {
    await this.tokenService.revokeToken(rawRefreshToken);
  }

  async logoutAll(userId: number): Promise<void> {
    await this.tokenService.revokeAllForUser(userId);
  }

  async changePassword(
    userId: number,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    const isValid = await this.passwordService.verify(
      user.passwordHash,
      currentPassword,
    );
    if (!isValid) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Current password is incorrect.',
      });
    }

    const passwordHash = await this.passwordService.hash(newPassword);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash, passwordChangedAt: new Date() },
    });
    await this.tokenService.revokeAllForUser(userId);
  }

  /** Always resolves; never reveals whether the email exists (spec §7). */
  async forgotPassword(email: string): Promise<string | null> {
    const normalizedEmail = email.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (!user) {
      return null;
    }

    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    return rawToken;
  }

  async resetPassword(rawToken: string, newPassword: string): Promise<void> {
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    const matched = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!matched || matched.usedAt || matched.expiresAt < new Date()) {
      throw new UnauthorizedException({
        code: 'INVALID_RESET_TOKEN',
        message: 'This password reset link is invalid or has expired.',
      });
    }

    const passwordHash = await this.passwordService.hash(newPassword);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: matched.userId },
        data: { passwordHash, passwordChangedAt: new Date() },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: matched.id },
        data: { usedAt: new Date() },
      }),
    ]);
    await this.tokenService.revokeAllForUser(matched.userId);
  }
}
