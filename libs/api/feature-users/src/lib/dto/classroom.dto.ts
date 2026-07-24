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
import type { UserRole } from '@language-learning-platform/shared-models';

const USER_ROLES: UserRole[] = ['STUDENT', 'TEACHER', 'ADMIN'];
const CEFR_LEVELS = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
const CEFR_TARGET_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
const ASSIGNMENT_STATUSES = ['draft', 'active', 'closed', 'cancelled'] as const;
const ANSWER_STRATEGIES = [
  'exact',
  'case_insensitive',
  'contains_lemma',
  'manual',
  'semantic',
] as const;

export class AssignPrimaryRoleDto {
  @IsIn(USER_ROLES)
  role!: UserRole;
}

export class SetUserActiveDto {
  @IsBoolean()
  isActive!: boolean;
}

export class SetUserLockedDto {
  @IsBoolean()
  locked!: boolean;
}

export class AssignTeacherStudentDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  teacherId!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  studentId!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  languageId?: number;
}

export class CreateClassGroupDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  languageId!: number;

  @IsIn(CEFR_TARGET_LEVELS)
  @IsOptional()
  cefrLevel?: (typeof CEFR_TARGET_LEVELS)[number];

  @IsString()
  @MaxLength(2000)
  @IsOptional()
  description?: string;
}

export class AddGroupMemberDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  userId!: number;
}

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
