import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,symlink,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {imageEndpoint,parseImageRequest,decodeGeneratedPng,generateStudioImage,parseImageReferences} from './studio-image-generation';
const c={base:'https://example.com/v1',model:'test-image',key:'secret'};
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/Z1sAAAAASUVORK5CYII=','base64');
test('generation requires explicit confirmation and secure config',()=>{assert.equal(imageEndpoint(c),'https://example.com/v1/images/generations');assert.throws(()=>imageEndpoint({...c,base:'http://example.com'}));assert.throws(()=>parseImageRequest({prompt:'scene'}));assert.throws(()=>decodeGeneratedPng({data:[{url:'https://example.com/image'}]}));assert.throws(()=>decodeGeneratedPng({data:[{b64_json:'AAAA'}]}))});
test('single generated PNG is saved under unique local path',async()=>{const root=await mkdtemp(join(tmpdir(),'studio-image-'));try{const result=await generateStudioImage({prompt:'market',confirmed:true},c,async(_url,init)=>{assert.equal(JSON.parse(String(init?.body)).n,1);return new Response(JSON.stringify({data:[{b64_json:png.toString('base64')}]}))},root);assert.match(result.path,/^\/media\/story\/generated\/[a-f0-9-]+\.png$/);assert.deepEqual(await readFile(join(root,result.path.slice('/media/story/'.length))),png)}finally{await rm(root,{recursive:true,force:true})}});
test('unsafe generated directory blocks external request',async()=>{const root=await mkdtemp(join(tmpdir(),'studio-image-link-'));try{await symlink(root,join(root,'generated'));await assert.rejects(()=>generateStudioImage({prompt:'market',confirmed:true},c,async()=>{assert.fail('must not call provider')},root))}finally{await rm(root,{recursive:true,force:true})}});

import {generatedImageMetadata} from './studio-image-generation';
test('generated metadata is bounded and excludes raw prompt and credentials',()=>{
 const m=generatedImageMetadata({prompt:'private text',context:{title:'Market',slot:0}},{path:'/media/story/generated/a.png',model:'example'},new Date('2026-01-01T00:00:00Z'));
 assert.deepEqual(m.tags,['AI生成','阅读配图','封面']);assert.match(m.note,/Market/);assert.match(m.note,/example/);assert.doesNotMatch(m.note,/private text/);
 const large=generatedImageMetadata({context:{title:'x'.repeat(1000),slot:-1}},{path:m.path,model:'y'.repeat(1000)});assert.ok(large.note.length<=500);assert.equal(large.tags.length,2);
});

test('reference edits require explicit transfer consent and use multipart',async()=>{const root=await mkdtemp(join(tmpdir(),'studio-image-ref-'));try{const path='/media/story/ref.png';await writeFile(join(root,'ref.png'),png);assert.throws(()=>parseImageReferences({references:[path]}));assert.throws(()=>parseImageReferences({references:['/media/story/../a.png'],referenceConfirmed:true}));const result=await generateStudioImage({prompt:'scene',confirmed:true,references:[path],referenceConfirmed:true},c,async(url,init)=>{assert.equal(url,'https://example.com/v1/images/edits');assert.ok(init?.body instanceof FormData);assert.equal(init.body.getAll('image[]').length,1);assert.equal(init.body.get('n'),'1');return new Response(JSON.stringify({data:[{b64_json:png.toString('base64')}]}))},root);assert.deepEqual(result.references,[path]);}finally{await rm(root,{recursive:true,force:true})}});

import {createLocalStudioImageStorage,createObjectStudioImageStorage} from './studio-image-storage';
test('object storage preserves legacy URL, reference consent and local fallback',async()=>{
 const root=await mkdtemp(join(tmpdir(),'studio-image-object-'));
 try{
  await writeFile(join(root,'ref.png'),png);
  const stored=new Map<string,Buffer>();
  const legacy=createLocalStudioImageStorage(root);
  const transport={ready:async()=>{},get:async(key:string)=>stored.get(key)??null,putGenerated:async(key:string,bytes:Buffer)=>{stored.set(key,bytes)}};
  const storage=createObjectStudioImageStorage(transport,legacy);
  const run=(reference:string)=>generateStudioImage({prompt:'scene',confirmed:true,references:[reference],referenceConfirmed:true},c,async(_url,init)=>{
   assert.ok(init?.body instanceof FormData);
   const ref=init.body.getAll('image[]')[0];assert.ok(ref instanceof Blob);assert.deepEqual(Buffer.from(await ref.arrayBuffer()),png);
   return new Response(JSON.stringify({data:[{b64_json:png.toString('base64')}]}));
  },root,async()=>{},storage);
  const first=await run('/media/story/ref.png');
  assert.match(first.path,/^\/media\/story\/generated\/[a-f0-9-]+\.png$/);
  assert.deepEqual(stored.get(first.path.slice('/media/story/'.length)),png);
  await assert.rejects(()=>readFile(join(root,first.path.slice('/media/story/'.length))),{code:'ENOENT'});
  const second=await run(first.path);
  assert.notEqual(second.path,first.path);
  assert.equal(stored.size,2);
  const broken=createObjectStudioImageStorage({...transport,get:async()=>{throw Error('object store unavailable')}},legacy);
  await assert.rejects(()=>generateStudioImage({prompt:'scene',confirmed:true,references:['/media/story/ref.png'],referenceConfirmed:true},c,async()=>{assert.fail('must not call provider')},root,async()=>{},broken),/object store unavailable/);
 }finally{await rm(root,{recursive:true,force:true})}
});
