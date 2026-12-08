import { Module } from '@nestjs/common';
import { LifeEventsController } from './life-events';
import { AppController, Database } from './routes';
import { ChatController } from './chat';
import { ChatSessions, ChatSessionsController } from './chat-sessions';
@Module({ controllers: [AppController, ChatController, ChatSessionsController, LifeEventsController], providers: [Database, ChatSessions] })
export class AppModule {}
