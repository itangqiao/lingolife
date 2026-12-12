import test from 'node:test';
import assert from 'node:assert/strict';
import {validSentenceReadingAssessment} from './sentence-reading-assessment';
test('self assessment explicitly identifies a remaining reading obstacle',()=>{
 for(const rating of ['retry','partial'])for(const focus of ['core','modifiers','meaning'])assert.ok(validSentenceReadingAssessment(rating,focus));
 assert.ok(validSentenceReadingAssessment('comfortable','none'));
 for(const [rating,focus] of [['retry','none'],['partial','none'],['comfortable','core'],['perfect','none'],['retry','unknown']])assert.equal(validSentenceReadingAssessment(rating,focus),false);
});
