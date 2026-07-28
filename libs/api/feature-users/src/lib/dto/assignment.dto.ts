import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const ASSIGNMENT_STATUSES = ['draft', 'active', 'closed', 'cancelled'] as const;

export class CreateExerciseAssignmentDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  questionId!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  title!: string;

  @IsString()
  @MaxLength(5000)
  @IsOptional()
  instructions?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  classGroupId?: number;

  @IsArray()
  @ArrayUnique()
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @IsOptional()
  studentIds?: number[];

  @IsISO8601()
  @IsOptional()
  startsAt?: string;

  @IsISO8601()
  @IsOptional()
  dueAt?: string;

  @IsIn(ASSIGNMENT_STATUSES)
  @IsOptional()
  status?: (typeof ASSIGNMENT_STATUSES)[number];
}

export class AssignmentFeedbackDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  @IsOptional()
  score?: number;

  @IsString()
  @MaxLength(5000)
  @IsOptional()
  feedback?: string;
}
