import { Type } from 'class-transformer';
import {
  IsInt,
  Min,
  IsOptional,
} from 'class-validator';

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
