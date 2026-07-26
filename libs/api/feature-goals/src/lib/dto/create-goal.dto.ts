import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import {
  TARGET_CEFR_LEVELS,
  TargetCefrLevel,
} from '@language-learning-platform/shared-constants';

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

  @ApiProperty({ type: [Number] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(2000)
  @ArrayUnique()
  @IsInt({ each: true })
  wordIds!: number[];

  @ApiPropertyOptional({ type: [Number] })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsInt({ each: true })
  exerciseTypeIds?: number[];

  @ApiPropertyOptional({ type: [Number] })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsInt({ each: true })
  questionIds?: number[];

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

  @ApiProperty({
    enum: ['daily', 'weekdays', 'three_times_week', 'weekly', 'custom'],
  })
  @IsIn(['daily', 'weekdays', 'three_times_week', 'weekly', 'custom'])
  studyFrequency!:
    | 'daily'
    | 'weekdays'
    | 'three_times_week'
    | 'weekly'
    | 'custom';

  @ApiPropertyOptional({ type: [Number] })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsInt({ each: true })
  @IsIn([0, 1, 2, 3, 4, 5, 6], { each: true })
  studyDays?: number[];

  @ApiPropertyOptional({ enum: TARGET_CEFR_LEVELS })
  @IsOptional()
  @IsIn(TARGET_CEFR_LEVELS)
  targetCefrLevel?: TargetCefrLevel;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}
