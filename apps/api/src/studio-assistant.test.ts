import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseStudioRequest,studioInstruction,validateStudioReply} from './studio-assistant';
const request={provider:'codex',mode:'cards',level:'B1',consent:true,messages:[{role:'user',content:'  20 words  '}]};
test('accepts bounded consented authoring and distinct mode instructions',()=>{
 const parsed=parseStudioRequest(request);assert.equal(parsed.messages[0].content,'20 words');
 assert.match(studioInstruction(parsed),/B1/);assert.match(studioInstruction(parsed),/TSV/);
 assert.match(studioInstruction({...parsed,mode:'story'}),/story outline/);
 assert.equal(validateStudioReply(' draft '),'draft');
});
test('rejects missing consent, invalid modes, roles, context and oversized output',()=>{
 for(const change of [{consent:false},{provider:'other'},{mode:'wrong'},{level:'D1'},{messages:[{role:'assistant',content:'x'}]},{messages:[{role:'user',content:' '}]},{messages:[{role:'user',content:'x'.repeat(3001)}]},{messages:[{role:'user',content:'x'},{role:'assistant',content:'a'.repeat(12000)},{role:'user',content:'x'},{role:'assistant',content:'a'.repeat(12000)},{role:'user',content:'x'},{role:'assistant',content:'a'.repeat(12000)},{role:'user',content:'x'}]}])assert.throws(()=>parseStudioRequest({...request,...change}));
 assert.throws(()=>validateStudioReply(' '));assert.throws(()=>validateStudioReply('x'.repeat(12001)));
});

test('reading and exercise requests specify machine-reviewable candidates',()=>{
 const parsed=parseStudioRequest(request);
 for(const mode of ['reading','exercise'] as const){
  const instruction=studioInstruction({...parsed,mode});
  assert.match(instruction,/JSON object/);
  assert.match(instruction,/zero-based integer/);
  assert.match(instruction,/mode:"(?:reading|exercise)"/);
 }
});
