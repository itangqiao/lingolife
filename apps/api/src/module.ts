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
import { FormationTransferController } from './formation-transfer-controller';
import { VocabularyGraphController } from './vocabulary-graph-controller';
import { SemanticContrastController } from './semantic-contrast-controller';
import { RegisterRewriteController } from './register-rewrite-controller';
import { RewriteDiagnosticController } from './rewrite-diagnostic-controller';
import { ErrorDrillController } from './error-drill-controller';
import { ErrorKnowledgeController } from './error-knowledge-controller';
import { GrammarPathController } from './grammar-path-controller';
import { SentenceStructureController } from './sentence-structure-controller';
import { PersonalSentenceController } from './personal-sentence-controller';
import { ReadingObstacleController } from './reading-obstacle-controller';
import { ChatSessions, ChatSessionsController } from './chat-sessions';
import { StudioExerciseController } from './studio-exercise-controller';
@Module({ controllers: [AppController, PronunciationController, PhoneticsController, ShadowingController, ConnectedSpeechController, IntensiveListeningController, MediaVocabularyController, WordFamilyController, WordFormationController, FormationTransferController, VocabularyGraphController, SemanticContrastController, RegisterRewriteController, RewriteDiagnosticController, ErrorDrillController, ErrorKnowledgeController, GrammarPathController, SentenceStructureController, PersonalSentenceController, ReadingObstacleController, ChatController, ChatSessionsController, LifeEventsController, StoryController, StoryCmsController, StudioExerciseController], providers: [Database, ChatSessions, StoryCmsGuard] })
export class AppModule {}
