import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AllExceptionsFilter, correlationIdMiddleware } from '@language-learning-platform/api-common';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app/app.module';

const GLOBAL_PREFIX = 'api/v1';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.use(correlationIdMiddleware);
  app.use(helmet());
  app.use(cookieParser(process.env['COOKIE_SECRET']));
  app.use(compression());

  app.enableCors({
    origin: process.env['WEB_ORIGIN'] ?? 'http://localhost:4200',
    credentials: true,
  });

  app.setGlobalPrefix(GLOBAL_PREFIX);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Language Learning Platform API')
    .setDescription('REST API for the Language Learning Platform.')
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('auth')
    .addTag('users')
    .addTag('languages')
    .addTag('words')
    .addTag('categories')
    .addTag('goals')
    .addTag('study')
    .addTag('reviews')
    .addTag('progress')
    .addTag('health')
    .build();
  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, swaggerDocument);

  const port = Number(process.env['API_PORT'] ?? 3000);
  await app.listen(port);
  Logger.log(`Application is running on: http://localhost:${port}/${GLOBAL_PREFIX}`);
  Logger.log(`Swagger docs available at: http://localhost:${port}/api/docs`);
}

bootstrap();
