import {
  Body,
  Controller,
  Delete,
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
import { CreateGoalDto } from './dto/create-goal.dto';
import { QueryGoalCatalogDto } from './dto/query-goal-catalog.dto';
import { UpdateGoalDto } from './dto/update-goal.dto';
import { GoalsService } from './goals.service';

@ApiTags('goals')
@Controller('goals')
export class GoalsController {
  constructor(private readonly goalsService: GoalsService) {}

  @Get()
  async findMany(
    @CurrentUser() user: AuthenticatedUser,
    @Query('languageId') languageId?: string,
  ) {
    return this.goalsService.findMany(
      user.id,
      languageId ? Number(languageId) : undefined,
    );
  }

  @Get('catalog')
  async catalog(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: QueryGoalCatalogDto,
  ) {
    return this.goalsService.catalog(user.id, query);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateGoalDto,
  ) {
    return this.goalsService.create(user.id, dto);
  }

  @Get(':id')
  async findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.goalsService.findOne(user.id, id);
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateGoalDto,
  ) {
    return this.goalsService.update(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<void> {
    await this.goalsService.remove(user.id, id);
  }
}
