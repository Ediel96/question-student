import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '@language-learning-platform/api-auth';
import type { AuthenticatedUser } from '@language-learning-platform/api-auth';
import { AddLanguageDto } from './dto/add-language.dto';
import { UpdateLanguageProfileDto } from './dto/update-language-profile.dto';
import { LanguagesService } from './languages.service';

@ApiTags('languages')
@Controller('users/me/languages')
export class UserLanguagesController {
  constructor(private readonly languagesService: LanguagesService) {}

  @Get()
  async list(@CurrentUser() user: AuthenticatedUser) {
    return this.languagesService.listUserLanguages(user.id);
  }

  @Post()
  async add(@CurrentUser() user: AuthenticatedUser, @Body() dto: AddLanguageDto) {
    return this.languagesService.addUserLanguage(user.id, dto);
  }

  @Patch(':languageId')
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('languageId', ParseIntPipe) languageId: number,
    @Body() dto: UpdateLanguageProfileDto,
  ) {
    return this.languagesService.updateUserLanguage(user.id, languageId, dto);
  }

  @Delete(':languageId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('languageId', ParseIntPipe) languageId: number,
  ): Promise<void> {
    await this.languagesService.removeUserLanguage(user.id, languageId);
  }
}
