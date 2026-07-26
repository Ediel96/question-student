import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '@language-learning-platform/api-auth';
import type { AuthenticatedUser } from '@language-learning-platform/api-auth';
import { StartSessionDto } from './dto/start-session.dto';
import { StudyService } from './study.service';

@ApiTags('study')
@Controller('study')
export class StudyController {
  constructor(private readonly studyService: StudyService) {}

  @Get('today')
  async today(
    @CurrentUser() user: AuthenticatedUser,
    @Query('languageId', ParseIntPipe) languageId: number,
  ) {
    return this.studyService.today(user.id, languageId);
  }

  @Get('next-question')
  async nextQuestion(
    @CurrentUser() user: AuthenticatedUser,
    @Query('languageId', ParseIntPipe) languageId: number,
    @Query('wordId') wordId?: string,
    @Query('goalId') goalId?: string,
    @Query('sessionId') sessionId?: string,
    @Query('mode') mode?: string,
  ) {
    return this.studyService.nextQuestion(
      user.id,
      languageId,
      wordId ? Number(wordId) : undefined,
      goalId ? Number(goalId) : undefined,
      sessionId ? Number(sessionId) : undefined,
      mode,
    );
  }

  @Post('sessions')
  @HttpCode(HttpStatus.CREATED)
  async startSession(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: StartSessionDto,
  ) {
    return this.studyService.startSession(user.id, dto.languageId, dto.goalId);
  }

  @Patch('sessions/:id/finish')
  async finishSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.studyService.finishSession(user.id, id);
  }
}
