import { Module } from '@nestjs/common';
import { StoryController } from './story';
import { StoryCmsController, StoryCmsGuard } from './story-cms';
import { LifeEventsController } from './life-events';
import { AppController, Database } from './routes';
import { ChatController } from './chat';
import { PronunciationController } from './pronunciation-controller';
import { PhoneticsController } from './phonetics-controller';
import { ShadowingController } from './shadowing-controller';
import { ConnectedSpeechController } from './connected-speech-controller';
import { IntensiveListeningController } from './intensive-listening-controller';
import { MediaVocabularyController } from './media-vocabulary-controller';
import { WordFamilyController } from './word-family-controller';
import { WordFormationController } from './word-formation-controller';
import { ChatSessions, ChatSessionsController } from './chat-sessions';
@Module({ controllers: [AppController, PronunciationController, PhoneticsController, ShadowingController, ConnectedSpeechController, IntensiveListeningController, MediaVocabularyController, WordFamilyController, WordFormationController, ChatController, ChatSessionsController, LifeEventsController, StoryController, StoryCmsController], providers: [Database, ChatSessions, StoryCmsGuard] })
export class AppModule {}
