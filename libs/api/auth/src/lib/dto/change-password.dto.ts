import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MinLength } from 'class-validator';
import type { ChangePasswordRequest } from '@language-learning-platform/shared-api-contracts';
import { PASSWORD_MIN_LENGTH, PASSWORD_REQUIREMENTS_MESSAGE, PASSWORD_STRENGTH_PATTERN } from '@language-learning-platform/shared-validation';

export class ChangePasswordDto implements ChangePasswordRequest {
  @ApiProperty()
  @IsString()
  currentPassword!: string;

  @ApiProperty({ minLength: PASSWORD_MIN_LENGTH })
  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH)
  @Matches(PASSWORD_STRENGTH_PATTERN, { message: PASSWORD_REQUIREMENTS_MESSAGE })
  newPassword!: string;
}
