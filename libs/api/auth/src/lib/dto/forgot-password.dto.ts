import { ApiProperty } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';
import type { ForgotPasswordRequest } from '@language-learning-platform/shared-api-contracts';

export class ForgotPasswordDto implements ForgotPasswordRequest {
  @ApiProperty()
  @IsEmail()
  email!: string;
}
