import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const ANSWER_STRATEGIES = [
  'exact',
  'case_insensitive',
  'contains_lemma',
  'manual',
  'semantic',
] as const;

export class CreateTeacherQuestionDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  wordId!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  exerciseTypeId!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  questionLanguageId?: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  questionText!: string;

  @IsString()
  @MaxLength(5000)
  @IsOptional()
  correctAnswer?: string;

  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @IsOptional()
  acceptedAnswers?: string[];

  @IsString()
  @MaxLength(5000)
  @IsOptional()
  explanation?: string;

  @IsIn(ANSWER_STRATEGIES)
  @IsOptional()
  answerEvaluationStrategy?: (typeof ANSWER_STRATEGIES)[number];

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  @IsOptional()
  difficulty?: number;
}

export class UpdateTeacherQuestionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  @IsOptional()
  questionText?: string;

  @IsString()
  @MaxLength(5000)
  @IsOptional()
  correctAnswer?: string;

  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @IsOptional()
  acceptedAnswers?: string[];

  @IsString()
  @MaxLength(5000)
  @IsOptional()
  explanation?: string;

  @IsIn(ANSWER_STRATEGIES)
  @IsOptional()
  answerEvaluationStrategy?: (typeof ANSWER_STRATEGIES)[number];

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  @IsOptional()
  difficulty?: number;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
