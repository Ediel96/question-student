import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Patch, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { ChangePasswordDto, CurrentUser } from '@language-learning-platform/api-auth';
import type { AuthenticatedUser } from '@language-learning-platform/api-auth';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersService } from './users.service';

const REFRESH_COOKIE_NAME = process.env['REFRESH_TOKEN_COOKIE_NAME'] ?? 'refresh_token';

@ApiTags('users')
@Controller('users/me')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  async me(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.getMe(user.id);
  }

  @Patch()
  async updateMe(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateMe(user.id, dto);
  }

  @Patch('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
  ): Promise<void> {
    await this.usersService.changePassword(user.id, dto.currentPassword, dto.newPassword);
  }

  @Get('sessions')
  async sessions(@CurrentUser() user: AuthenticatedUser, @Req() req: Request) {
    const rawToken = req.signedCookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    return this.usersService.listSessions(user.id, rawToken);
  }

  @Delete('sessions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revokeSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseIntPipe) sessionId: number,
  ): Promise<void> {
    await this.usersService.revokeSession(user.id, sessionId);
  }
}
