import { ApiProperty } from '@nestjs/swagger';
import { IsInt } from 'class-validator';

export class StartSessionDto {
  @ApiProperty()
  @IsInt()
  languageId!: number;
}
