import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsInt, IsOptional, IsString, Min, MaxLength } from 'class-validator';
import { TARGET_CEFR_LEVELS, TargetCefrLevel } from '@language-learning-platform/shared-constants';

export class CreateGoalDto {
  @ApiProperty()
  @IsInt()
  languageId!: number;

  @ApiProperty({ maxLength: 180 })
  @IsString()
  @MaxLength(180)
  goalName!: string;

  @ApiProperty()
  @IsInt()
  @Min(1)
  targetWordCount!: number;

  @ApiProperty()
  @IsDateString()
  startDate!: string;

  @ApiProperty()
  @IsDateString()
  targetDate!: string;

  @ApiProperty()
  @IsInt()
  @Min(1)
  dailyNewWordTarget!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  dailyReviewTarget?: number;

  @ApiPropertyOptional({ enum: TARGET_CEFR_LEVELS })
  @IsOptional()
  @IsIn(TARGET_CEFR_LEVELS)
  targetCefrLevel?: TargetCefrLevel;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}
