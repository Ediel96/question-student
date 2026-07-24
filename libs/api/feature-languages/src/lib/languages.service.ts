import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@language-learning-platform/api-database';
import { AddLanguageDto } from './dto/add-language.dto';
import { UpdateLanguageProfileDto } from './dto/update-language-profile.dto';

@Injectable()
export class LanguagesService {
  constructor(private readonly prisma: PrismaService) {}

  async listLanguages() {
    return this.prisma.language.findMany({
      where: { isActive: true },
      orderBy: { languageName: 'asc' },
    });
  }

  async listUserLanguages(userId: number) {
    return this.prisma.userLanguageProfile.findMany({
      where: { userId },
      include: { language: true },
      orderBy: { startedAt: 'desc' },
    });
  }

  async addUserLanguage(userId: number, dto: AddLanguageDto) {
    const language = await this.prisma.language.findUnique({ where: { id: dto.languageId } });
    if (!language || !language.isActive) {
      throw new NotFoundException({ code: 'LANGUAGE_NOT_FOUND', message: 'Language not found.' });
    }

    const existing = await this.prisma.userLanguageProfile.findUnique({
      where: { userId_languageId: { userId, languageId: dto.languageId } },
    });
    if (existing) {
      throw new ConflictException({
        code: 'LANGUAGE_ALREADY_ADDED',
        message: 'You are already studying this language.',
      });
    }

    return this.prisma.userLanguageProfile.create({
      data: {
        userId,
        languageId: dto.languageId,
        currentCefrLevel: 'A1',
        targetCefrLevel: dto.targetCefrLevel,
        dailyNewWordLimit: dto.dailyNewWordLimit ?? 10,
        dailyReviewLimit: dto.dailyReviewLimit ?? 30,
      },
      include: { language: true },
    });
  }

  async updateUserLanguage(userId: number, languageId: number, dto: UpdateLanguageProfileDto) {
    await this.findProfileOrThrow(userId, languageId);
    return this.prisma.userLanguageProfile.update({
      where: { userId_languageId: { userId, languageId } },
      data: dto,
      include: { language: true },
    });
  }

  async removeUserLanguage(userId: number, languageId: number): Promise<void> {
    await this.findProfileOrThrow(userId, languageId);
    await this.prisma.userLanguageProfile.delete({
      where: { userId_languageId: { userId, languageId } },
    });
  }

  private async findProfileOrThrow(userId: number, languageId: number) {
    const profile = await this.prisma.userLanguageProfile.findUnique({
      where: { userId_languageId: { userId, languageId } },
    });
    if (!profile) {
      throw new NotFoundException({
        code: 'LANGUAGE_PROFILE_NOT_FOUND',
        message: 'You are not studying this language.',
      });
    }
    return profile;
  }
}
