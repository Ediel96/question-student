import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional } from 'class-validator';
import { TARGET_CEFR_LEVELS, TargetCefrLevel } from '@language-learning-platform/shared-constants';

export class AddLanguageDto {
  @ApiProperty()
  @IsInt()
  languageId!: number;

  @ApiPropertyOptional({ enum: TARGET_CEFR_LEVELS })
  @IsOptional()
  @IsIn(TARGET_CEFR_LEVELS)
  targetCefrLevel?: TargetCefrLevel;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  dailyNewWordLimit?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  dailyReviewLimit?: number;
}
