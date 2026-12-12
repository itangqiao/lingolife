import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTimestamp,parseSubtitles,cueAt,playableCue,formatMediaTime } from '../src/features/training/model/local-subtitles.ts';
import { gradeLocalDictation } from '../src/utils/speech-comparison.ts';
test('SRT accepts BOM, CRLF, multiline and comma milliseconds',()=>{
 const r=parseSubtitles('\uFEFF1\r\n00:00:01,250 --> 00:00:03,500\r\n<i>Hello</i>\r\nthere.\r\n\r\n2\r\n00:00:04,000 --> 00:00:06,000\r\nGood morning.');
 assert.equal(r.format,'SRT');assert.equal(r.skipped,0);assert.deepEqual(r.cues.map(c=>[c.start,c.end,c.text]),[[1.25,3.5,'Hello\nthere.'],[4,6,'Good morning.']]);
});
test('VTT supports header, IDs, settings and safe text display',()=>{
 const r=parseSubtitles('WEBVTT\n\nNOTE comment\nignored\n\nabc\n00:01.000 --> 00:02.500 align:start\n<v Alice>Hello &amp; goodbye.</v>\n\n00:02.000 --> 00:04.000\nWorld');
 assert.equal(r.format,'VTT');assert.equal(r.cues.length,2);assert.equal(r.cues[0].text,'Hello & goodbye.');assert.equal(cueAt(r.cues,2.2)?.text,'World');assert.equal(cueAt(r.cues,4),undefined);
});
test('skip invalid intervals and report invalid blocks',()=>{
 const r=parseSubtitles('1\n00:00:02,000 --> 00:00:01,000\nInvalid\n\n2\n00:00:03,000 --> 00:00:04,000\nFine');
 assert.equal(r.skipped,1);assert.equal(r.cues.length,1);assert.throws(()=>parseSubtitles('broken'));assert.equal(parseTimestamp('00:60.000'),null);assert.equal(parseTimestamp('1:02:03.004'),3723.004);
});
test('clip to media duration and reject out-of-range cues',()=>{
 const cue={id:'a',start:3,end:8,text:'hi'};
 assert.deepEqual(playableCue(cue,6),{start:3,end:6});assert.equal(playableCue(cue,3),null);assert.equal(playableCue(cue,Infinity),null);assert.equal(formatMediaTime(3723),'1:02:03');
});
test('local dictation supports explicit blank and word alignment',()=>{
 assert.equal(gradeLocalDictation('Hello there','')?.missing,2);
 assert.equal(gradeLocalDictation('I take the bus','I take bus')?.missing,1);
 assert.equal(gradeLocalDictation('hello','word '.repeat(201)),null);
});
