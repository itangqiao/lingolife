import test from 'node:test';
import assert from 'node:assert/strict';
import {healthRules,parseHealthPage,selectHealthRule} from './studio-health';
test('health rules have stable unique identifiers and declared scopes',()=>{
 const rules=healthRules(new Date('2026-12-10'));
 assert.equal(new Set(rules.map(r=>r.id)).size,rules.length);
 assert.ok(rules.every(r=>r.scope.trim()&&r.action.trim()));
 assert.ok(selectHealthRule('missing-scene-art',rules).query.sql.includes('StoryAsset'));
 assert.ok(selectHealthRule('unreferenced-asset',rules).query.sql.includes('StorySeason'));
 assert.ok(selectHealthRule('old-unpublished',rules).query.sql.includes('StudioProductionStoryOutput'));
 assert.throws(()=>selectHealthRule('unknown',rules));
});
test('health detail page validation and inactivity boundary are explicit',()=>{
 assert.equal(parseHealthPage(undefined),1);assert.equal(parseHealthPage('2'),2);
 for(const x of ['0','-1','1.5','100001','abc',null])assert.throws(()=>parseHealthPage(x));
 const rule=selectHealthRule('quiet-word',healthRules(new Date('2026-12-10T00:00:00Z')));
 assert.ok(rule.query.values.some(v=>v instanceof Date&&v.toISOString()==='2026-09-11T00:00:00.000Z'));
 assert.ok(rule.query.sql.includes('WordSenseCollocationReview'));
});
