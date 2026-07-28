import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  Min,
  IsOptional,
} from 'class-validator';
import type { UserRole } from '@language-learning-platform/shared-models';

const USER_ROLES: UserRole[] = ['STUDENT', 'TEACHER', 'ADMIN'];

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
