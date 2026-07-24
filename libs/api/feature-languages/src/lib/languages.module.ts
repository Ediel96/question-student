import { Module } from '@nestjs/common';
import { LanguagesController } from './languages.controller';
import { UserLanguagesController } from './user-languages.controller';
import { LanguagesService } from './languages.service';

@Module({
  controllers: [LanguagesController, UserLanguagesController],
  providers: [LanguagesService],
  exports: [LanguagesService],
})
export class LanguagesModule {}
