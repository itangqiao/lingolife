import { Module } from '@nestjs/common';
import { AppController, Database } from './routes';
import { ChatController } from './chat';
import { ChatSessions, ChatSessionsController } from './chat-sessions';
@Module({ controllers: [AppController, ChatController, ChatSessionsController], providers: [Database, ChatSessions] })
export class AppModule {}
