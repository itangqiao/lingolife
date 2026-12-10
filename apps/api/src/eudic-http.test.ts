import test from 'node:test';
import assert from 'node:assert/strict';
import {requestExplain,readBoundedJson,EUDIC_RESPONSE_LIMIT} from './eudic-http';

test('requests only the fixed HTTPS upstream with encoded word and server authorization',async()=>{
 const mock:typeof fetch=async(input,init)=>{
  const url=new URL(String(input));
  assert.equal(url.origin,'https://api.frdic.com');
  assert.equal(url.pathname,'/api/open/v1/dicts/explain');
  assert.equal(url.searchParams.get('word'),"take off");
  assert.equal(url.searchParams.get('language'),'en');
  assert.equal(init?.method,'GET');
  assert.equal(init?.redirect,'error');
  assert.equal(new Headers(init?.headers).get('Authorization'),'NIS test-only');
  assert.equal(url.href.includes('test-only'),false);
  assert.ok(init?.signal instanceof AbortSignal);
  return new Response(JSON.stringify({fixture:true}));
 };
 assert.deepEqual(await readBoundedJson(await requestExplain('take off','NIS test-only',mock)),{fixture:true});
});

test('reads valid UTF-8 JSON including split multi-byte characters',async()=>{
 const bytes=new TextEncoder().encode('{"meaning":"你好"}');
 const body=new ReadableStream<Uint8Array>({start(c){for(const byte of bytes)c.enqueue(Uint8Array.of(byte));c.close()}});
 assert.deepEqual(await readBoundedJson(new Response(body)),{meaning:'你好'});
});

test('cancels oversized streamed response and releases its reader',async()=>{
 let cancelled=false;
 const response=new Response(new ReadableStream<Uint8Array>({
  start(c){c.enqueue(new Uint8Array(EUDIC_RESPONSE_LIMIT));c.enqueue(Uint8Array.of(1))},
  cancel(){cancelled=true}
 }));
 await assert.rejects(readBoundedJson(response),/too large/);
 assert.equal(cancelled,true);assert.equal(response.body?.locked,false);
});

test('rejects empty, malformed, and invalid UTF-8 responses',async()=>{
 await assert.rejects(readBoundedJson(new Response(null)),/Empty/);
 await assert.rejects(readBoundedJson(new Response('<html>error</html>')),SyntaxError);
 await assert.rejects(readBoundedJson(new Response(Uint8Array.of(0xff))));
});

test('network rejection propagates without returning invented dictionary data',async()=>{
 const mock:typeof fetch=async()=>{throw Error('offline')};
 await assert.rejects(requestExplain('hello','NIS test-only',mock),/offline/);
});
