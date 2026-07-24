import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '@language-learning-platform/api-auth';
import { PrismaService } from '@language-learning-platform/api-database';

@ApiTags('categories')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async list() {
    return this.prisma.category.findMany({ orderBy: { name: 'asc' } });
  }
}
