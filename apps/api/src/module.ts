import { Module } from '@nestjs/common';
import { StoryController } from './story';
import { StoryCmsController, StoryCmsGuard } from './story-cms';
import { LifeEventsController } from './life-events';
import { AppController, Database } from './routes';
import { ChatController } from './chat';
import { PronunciationController } from './pronunciation-controller';
import { ChatSessions, ChatSessionsController } from './chat-sessions';
@Module({ controllers: [AppController, PronunciationController, ChatController, ChatSessionsController, LifeEventsController, StoryController, StoryCmsController], providers: [Database, ChatSessions, StoryCmsGuard] })
export class AppModule {}
