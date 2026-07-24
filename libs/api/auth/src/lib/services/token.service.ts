import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService, User } from '@language-learning-platform/api-database';
import type { UserRole } from '@language-learning-platform/shared-models';
import { parseDurationToMs } from './duration.util';

export interface AccessTokenPayload {
  sub: number;
  email: string;
  role: UserRole;
}

export interface IssuedRefreshToken {
  raw: string;
  familyId: string;
  expiresAt: Date;
}

export interface RefreshMetadata {
  userAgent?: string;
  ipAddress?: string;
}

export function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

@Injectable()
export class TokenService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  signAccessToken(user: Pick<User, 'id' | 'email' | 'role'>): string {
    const payload: AccessTokenPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };
    return this.jwtService.sign(payload, {
      secret: process.env['JWT_ACCESS_SECRET'],
      expiresIn: Math.floor(
        parseDurationToMs(process.env['JWT_ACCESS_EXPIRES_IN'] ?? '15m') / 1000,
      ),
    });
  }

  async issueRefreshToken(
    userId: number,
    metadata: RefreshMetadata,
    familyId: string = randomUUID(),
  ): Promise<IssuedRefreshToken> {
    const raw = randomBytes(48).toString('base64url');
    const expiresAt = new Date(
      Date.now() +
        parseDurationToMs(process.env['JWT_REFRESH_EXPIRES_IN'] ?? '7d'),
    );

    await this.prisma.refreshToken.create({
      data: {
        userId,
        familyId,
        tokenHash: hashToken(raw),
        expiresAt,
        userAgent: metadata.userAgent?.slice(0, 255),
        ipAddress: metadata.ipAddress?.slice(0, 45),
      },
    });

    return { raw, familyId, expiresAt };
  }

  /**
   * Validates and rotates a refresh token. If the token was already rotated
   * (reused), the entire family is revoked and the attempt is rejected —
   * this is the standard refresh-token-theft detection pattern.
   */
  async rotateRefreshToken(
    rawToken: string,
    metadata: RefreshMetadata,
  ): Promise<{ user: User; issued: IssuedRefreshToken }> {
    const tokenHash = hashToken(rawToken);
    const existing = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!existing) {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Invalid refresh token.',
      });
    }

    if (existing.revokedAt || existing.expiresAt < new Date()) {
      await this.prisma.refreshToken.updateMany({
        where: { familyId: existing.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException({
        code: 'REFRESH_TOKEN_REUSED',
        message:
          'This refresh token is no longer valid. All sessions in this family were revoked.',
      });
    }

    await this.prisma.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
    });

    const issued = await this.issueRefreshToken(
      existing.userId,
      metadata,
      existing.familyId,
    );
    return { user: existing.user, issued };
  }

  async revokeToken(rawToken: string): Promise<void> {
    const tokenHash = hashToken(rawToken);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllForUser(userId: number): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeById(userId: number, tokenId: number): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { id: tokenId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async listActiveSessions(userId: number) {
    return this.prisma.refreshToken.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
  }

  refreshCookieMaxAgeMs(): number {
    return parseDurationToMs(process.env['JWT_REFRESH_EXPIRES_IN'] ?? '7d');
  }
}
