import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '@language-learning-platform/api-auth';
import type { AuthenticatedUser } from '@language-learning-platform/api-auth';
import { ProgressService } from './progress.service';

@ApiTags('progress')
@Controller('progress')
export class ProgressController {
  constructor(private readonly progressService: ProgressService) {}

  @Get('dashboard')
  async dashboard(@CurrentUser() user: AuthenticatedUser, @Query('languageId', ParseIntPipe) languageId: number) {
    return this.progressService.dashboard(user.id, languageId);
  }

  @Get('timeline')
  async timeline(@CurrentUser() user: AuthenticatedUser, @Query('languageId', ParseIntPipe) languageId: number) {
    return this.progressService.timeline(user.id, languageId);
  }

  @Get('status-distribution')
  async statusDistribution(
    @CurrentUser() user: AuthenticatedUser,
    @Query('languageId', ParseIntPipe) languageId: number,
  ) {
    return this.progressService.statusDistribution(user.id, languageId);
  }

  @Get('exercise-accuracy')
  async exerciseAccuracy(
    @CurrentUser() user: AuthenticatedUser,
    @Query('languageId', ParseIntPipe) languageId: number,
  ) {
    return this.progressService.exerciseAccuracy(user.id, languageId);
  }

  @Get('words/:wordId/history')
  async wordHistory(@CurrentUser() user: AuthenticatedUser, @Param('wordId', ParseIntPipe) wordId: number) {
    return this.progressService.wordHistory(user.id, wordId);
  }
}
