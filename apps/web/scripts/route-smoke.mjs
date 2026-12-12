import assert from 'node:assert/strict';
import { pagePaths, storyRouteDestinations } from '../src/routes/route-state.ts';
const base=new URL(process.env.LINGOLIFE_WEB_URL||'http://127.0.0.1:4173');
if(!['127.0.0.1','localhost','[::1]'].includes(base.hostname))throw Error('Use a loopback address or local SSH tunnel; this application is not authenticated.');
if(base.pathname!=='/'||base.search||base.hash)throw Error('Use the web origin without a path, query or hash.');
const shell=/<div\s+id=["']app["']\s*>/i;
async function get(path,accept='text/html'){
  const response=await fetch(new URL(path,base),{headers:{accept},redirect:'manual',signal:AbortSignal.timeout(15000)});
  return {status:response.status,type:response.headers.get('content-type')||'',body:await response.text()};
}
const routes=[...new Set(['/',...Object.values(pagePaths),...storyRouteDestinations.map(d=>'/story/'+d),'/vocabulary/breadth','/practice?kind=review&limit=10','/story/reading?level=B1&chapter=example','/route-smoke-nonexistent'])];
let index='';
for(const path of routes){
  const res=await get(path);
  assert.equal(res.status,200,path);
  assert.match(res.type,/text\/html/,path);
  assert.match(res.body,shell,path);
  if(path==='/')index=res.body;
  console.log('PASS SPA',path);
}
const asset=index.match(/<script[^>]+src=["']([^"']+)["']/i)?.[1];
assert.ok(asset,'index must reference its entry script');
assert.equal(new URL(asset,base).origin,base.origin,'entry must be local');
const script=await get(asset,'*/*');
assert.equal(script.status,200,asset);
assert.match(script.type,/(java|ecma)script/,asset);
assert.doesNotMatch(script.body,shell,asset);
console.log('PASS asset',asset);
const api=await get('/api/words','application/json');
assert.equal(api.status,200,'API must be reachable');
assert.match(api.type,/json/,'API must be JSON');
assert.ok(Array.isArray(JSON.parse(api.body)),'API words response must be an array');
const proto=await get('/prototype/lingolife_demo.html');
assert.equal(proto.status,200,'prototype must be reachable');
assert.match(proto.type,/text\/html/);
assert.doesNotMatch(proto.body,shell,'prototype must not return Vue index');
for(const path of ['/api/route-smoke-nonexistent','/prototype/route-smoke-nonexistent','/assets/route-smoke-nonexistent.js']){
  const result=await get(path);
  assert.equal(result.status,404,path);
  assert.doesNotMatch(result.body,shell,path);
  console.log('PASS 404',path);
}
console.log('HTTP route smoke passed (read-only). Browser navigation and rendering require separate tests.');
