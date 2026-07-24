import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsInt, IsOptional } from 'class-validator';
import { CEFR_LEVELS, CefrLevel, TARGET_CEFR_LEVELS, TargetCefrLevel } from '@language-learning-platform/shared-constants';

export class UpdateLanguageProfileDto {
  @ApiPropertyOptional({ enum: CEFR_LEVELS })
  @IsOptional()
  @IsIn(CEFR_LEVELS)
  currentCefrLevel?: CefrLevel;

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

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
