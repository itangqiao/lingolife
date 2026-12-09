import test from 'node:test';
import assert from 'node:assert/strict';
import {parseDiagnostic,diagnosticPrompt} from './rewrite-diagnostic';
const response='She go to work every day.';
const payload={summary:'动词形式需要调整。',revision:'She goes to work every day.',issues:[{kind:'grammar',quote:'She go',replacement:'She goes',reason:'第三人称单数。'}]};
test('diagnostic uses exact original offsets; accepts valid alternatives with no issues',()=>{
 const result=parseDiagnostic(JSON.stringify(payload),response);
 assert.equal(response.slice(result.issues[0].start,result.issues[0].end),'She go');
 assert.deepEqual(parseDiagnostic(JSON.stringify({summary:'自然表达',revision:response,issues:[]}),response).issues,[]);
});
test('reject invented, ambiguous, duplicate, invalid or unchanged excerpts',()=>{
 for(const issue of [{...payload.issues[0],quote:'invented'},{...payload.issues[0],kind:'other'},{...payload.issues[0],replacement:'She go'}])assert.throws(()=>parseDiagnostic(JSON.stringify({...payload,issues:[issue]}),response));
 assert.throws(()=>parseDiagnostic(JSON.stringify(payload),'She go. She go.'));
 assert.throws(()=>parseDiagnostic(JSON.stringify({...payload,issues:[...payload.issues,...payload.issues]}),response));
});
test('only explicitly scoped task and response are transmitted',()=>{
 const snapshot={source:'source',instruction:'instruction',criteria:['criterion'],response,kind:'academic',level:'B1',secret:'exclude',history:['exclude']};
 const parsed=JSON.parse(diagnosticPrompt(snapshot));
 assert.equal(parsed.response,response);assert.ok(!('secret' in parsed));assert.ok(!('history' in parsed));assert.deepEqual(Object.keys(parsed),['source','instruction','criteria','response','targetRegister','suggestedLevel']);
});
