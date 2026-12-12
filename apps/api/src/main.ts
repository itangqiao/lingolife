import 'reflect-metadata';
import { config } from 'dotenv';
import { resolve } from 'node:path';
import { json, static as serveStatic } from 'express';
import type { Request, Response } from 'express';
config({ path: resolve(__dirname, '../../../.env') });
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './module';
import {configuredGeneratedS3} from './modules/studio/media/studio-generated-s3';
import {generatedMediaMiddleware} from './modules/studio/media/studio-generated-media-http';
async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.use(json({ limit: '16mb' }));
  const projectRoot = resolve(__dirname, '../../..');
  const mediaStore=configuredGeneratedS3();
  if(mediaStore)app.use('/media/story/generated',generatedMediaMiddleware(resolve(projectRoot,'apps/web/public/media/story'),mediaStore));
  app.getHttpAdapter().getInstance().get('/prototype/lingolife_demo.html', (_req: Request, res: Response) => res.sendFile(resolve(projectRoot, 'lingolife_demo.html')));
  app.use('/prototype/vendor', serveStatic(resolve(projectRoot, 'vendor'), { index: false, dotfiles: 'deny' }));
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  await app.listen(3000, '127.0.0.1');
}
void bootstrap();
