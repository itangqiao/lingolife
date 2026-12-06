import { Module } from '@nestjs/common';
import { AppController, Database } from './routes';
import { ChatController } from './chat';
@Module({ controllers: [AppController, ChatController], providers: [Database] })
export class AppModule {}
