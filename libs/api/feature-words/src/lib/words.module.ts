import { Module } from '@nestjs/common';
import { CategoriesController } from './categories.controller';
import { WordsController } from './words.controller';
import { WordsService } from './words.service';

@Module({
  controllers: [WordsController, CategoriesController],
  providers: [WordsService],
  exports: [WordsService],
})
export class WordsModule {}
