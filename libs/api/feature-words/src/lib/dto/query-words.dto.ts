import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from '@language-learning-platform/api-common';
import { LEARNING_STATUSES, LearningStatus, TARGET_CEFR_LEVELS, TargetCefrLevel } from '@language-learning-platform/shared-constants';

export class QueryWordsDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  languageId?: number;

  @ApiPropertyOptional({ enum: TARGET_CEFR_LEVELS })
  @IsOptional()
  @IsIn(TARGET_CEFR_LEVELS)
  cefrLevel?: TargetCefrLevel;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  categoryId?: number;

  @ApiPropertyOptional({ enum: LEARNING_STATUSES })
  @IsOptional()
  @IsIn(LEARNING_STATUSES)
  status?: LearningStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  dueForReview?: boolean;
}
