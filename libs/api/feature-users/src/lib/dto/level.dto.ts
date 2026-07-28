import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const CEFR_LEVELS = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
const CEFR_TARGET_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;

export class CreateLevelProposalDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  studentId!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  languageId!: number;

  @IsIn(CEFR_TARGET_LEVELS)
  toLevel!: (typeof CEFR_TARGET_LEVELS)[number];

  @IsString()
  @MaxLength(5000)
  @IsOptional()
  rationale?: string;
}

export class DecideLevelProposalDto {
  @IsIn(['approved', 'rejected'])
  status!: 'approved' | 'rejected';

  @IsString()
  @MaxLength(5000)
  @IsOptional()
  decisionNote?: string;
}

export class UpsertLevelRequirementDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  languageId!: number;

  @IsIn(CEFR_LEVELS)
  fromLevel!: (typeof CEFR_LEVELS)[number];

  @IsIn(CEFR_TARGET_LEVELS)
  toLevel!: (typeof CEFR_TARGET_LEVELS)[number];

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  minimumAccuracy!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  minimumMastered!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  minimumReviews!: number;
}
