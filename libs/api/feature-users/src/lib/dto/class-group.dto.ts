import { Type } from 'class-transformer';
import {
  IsInt,
  Min,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  IsIn,
} from 'class-validator';

const CEFR_TARGET_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;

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
