import { Module } from '@nestjs/common';
import { StoryController } from './story';
import { LifeEventsController } from './life-events';
import { AppController, Database } from './routes';
import { ChatController } from './chat';
import { ChatSessions, ChatSessionsController } from './chat-sessions';
@Module({ controllers: [AppController, ChatController, ChatSessionsController, LifeEventsController, StoryController], providers: [Database, ChatSessions] })
export class AppModule {}
