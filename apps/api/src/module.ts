import { Module } from '@nestjs/common';
import { AppController, Database } from './routes';
@Module({ controllers: [AppController], providers: [Database] })
export class AppModule {}
