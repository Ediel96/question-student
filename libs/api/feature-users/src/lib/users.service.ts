import { Injectable, NotFoundException } from '@nestjs/common';
import type { SessionSummary } from '@language-learning-platform/shared-api-contracts';
import type { UserProfile } from '@language-learning-platform/shared-models';
import { PrismaService } from '@language-learning-platform/api-database';
import { AuthService, TokenService, hashToken, toUserProfile } from '@language-learning-platform/api-auth';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
    private readonly tokenService: TokenService,
  ) {}

  async getMe(userId: number): Promise<UserProfile> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    return toUserProfile(user);
  }

  async updateMe(userId: number, dto: UpdateProfileDto): Promise<UserProfile> {
    if (dto.nativeLanguageId !== undefined) {
      const language = await this.prisma.language.findUnique({ where: { id: dto.nativeLanguageId } });
      if (!language) {
        throw new NotFoundException({ code: 'LANGUAGE_NOT_FOUND', message: 'Native language not found.' });
      }
    }
    const user = await this.prisma.user.update({ where: { id: userId }, data: dto });
    return toUserProfile(user);
  }

  async changePassword(userId: number, currentPassword: string, newPassword: string): Promise<void> {
    await this.authService.changePassword(userId, currentPassword, newPassword);
  }

  async listSessions(userId: number, currentRawRefreshToken?: string): Promise<SessionSummary[]> {
    const sessions = await this.tokenService.listActiveSessions(userId);
    const currentHash = currentRawRefreshToken ? hashToken(currentRawRefreshToken) : null;
    return sessions.map((session) => ({
      id: session.id,
      createdAt: session.createdAt.toISOString(),
      expiresAt: session.expiresAt.toISOString(),
      userAgent: session.userAgent,
      ipAddress: session.ipAddress,
      isCurrent: currentHash !== null && session.tokenHash === currentHash,
    }));
  }

  async revokeSession(userId: number, sessionId: number): Promise<void> {
    await this.tokenService.revokeById(userId, sessionId);
  }
}
