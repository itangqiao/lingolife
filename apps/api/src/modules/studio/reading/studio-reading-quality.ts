import type {PrismaClient} from '@prisma/client';
import type {Candidate} from './studio-reading-candidate';
import {readingCandidateIssues} from './studio-reading-candidate';
import {auditLearnerDifficulty} from '../../../shared/learner-difficulty';
import {auditVocabularyProfile} from '../../vocabulary/words/vocabulary-profile';
import {analyzeMorphology} from '../../../shared/english-morphology';
import {countTargetOccurrences} from './studio-reading-sequence';
import {readingQuality,learnerFit} from './studio-reading-quality-rules';
export async function auditStudioReading(db:PrismaClient,candidate:Candidate){
 const paragraphs=candidate.paragraphs??[],vocabulary=candidate.vocabulary??[],text=paragraphs.join('\n\n'),tokens=analyzeMorphology(text);
 const targetRows=vocabulary.map(v=>({text:v.text,count:countTargetOccurrences(paragraphs,v.text)}));
 const [learner,profile]=await Promise.all([auditLearnerDifficulty(db,text,{strictEvidence:true},tokens),auditVocabularyProfile(db,text,candidate.level,tokens)]);
 const quality=readingQuality(candidate.level,paragraphs,targetRows,candidate.questions.length);
 return {words:quality.wordCount,targets:vocabulary.length,questions:candidate.questions.length,quality,fit:learnerFit(learner),learner,profile,targetsReport:targetRows,issues:readingCandidateIssues(candidate),auditedAt:new Date().toISOString(),notice:'编辑质量分只评价可计算结构指标，篇幅与词级负担阈值为产品启发式；CEFR词表和个人记录是参考线索。语言自然度、语境义项、主旨及答案正确性仍须人工核对。'};
}
