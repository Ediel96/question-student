import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsInt, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import type { RegisterRequest } from '@language-learning-platform/shared-api-contracts';
import { PASSWORD_MIN_LENGTH, PASSWORD_REQUIREMENTS_MESSAGE, PASSWORD_STRENGTH_PATTERN } from '@language-learning-platform/shared-validation';

export class RegisterDto implements RegisterRequest {
  @ApiProperty({ minLength: 3, maxLength: 80 })
  @IsString()
  @MinLength(3)
  @MaxLength(80)
  username!: string;

  @ApiProperty()
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty({ minLength: PASSWORD_MIN_LENGTH })
  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH)
  @Matches(PASSWORD_STRENGTH_PATTERN, { message: PASSWORD_REQUIREMENTS_MESSAGE })
  password!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  displayName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  nativeLanguageId?: number;
}
