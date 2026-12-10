import test from 'node:test';
import assert from 'node:assert/strict';
import {buildMediaCatalog,safeMediaPath,mediaKind,scanStoryMedia,verifyStoryMediaFile,parseReadingMediaCheck,checkReadingMediaFiles} from './studio-media';
import {mkdtemp,mkdir,writeFile,symlink,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('media catalog tracks historical and draft references and missing posters',()=>{
 const rev={id:'r1',chapterId:'a2-01',version:1,title:'Chapter',publishedAt:new Date(),chapter:{level:'A2'},payload:{scenes:[{art:'arrival',media:{type:'gif',src:'/media/story/a.gif',poster:'/media/story/a.png',alt:'Scene'}}]}};
 const result=buildMediaCatalog([{key:'arrival',kind:'builtin-svg',locator:'arrival'}],[{level:'A2',title:'Season',coverAssetKey:'arrival'}],[rev,{...rev,id:'r2',version:2,publishedAt:null}],{files:[{path:'/media/story/a.gif',kind:'gif',bytes:100}],complete:true,notice:''});
 assert.equal(result.items.find(r=>r.id==='asset:arrival')?.references.length,3);
 assert.equal(result.items.find(r=>r.locator==='/media/story/a.gif')?.references.length,2);
 assert.equal(result.items.find(r=>r.locator==='/media/story/a.png')?.status,'missing');
 assert.equal(result.referenceComplete,true);
 const partial=buildMediaCatalog([],[],[rev],{files:[],complete:false,notice:''},false);
 assert.equal(partial.items.find(r=>r.locator==='/media/story/a.png')?.status,'unknown');
 assert.equal(partial.referenceComplete,false);
});
test('scanner lists supported real files and skips symlinks and unsafe paths',async()=>{
 assert.equal(mediaKind('/media/story/lesson.vtt'),'subtitle');
 assert.equal(safeMediaPath('/media/story/../private.mp3'),false);
 assert.equal(safeMediaPath('/media/story/%2e%2e/private.mp3'),false);
 const root=await mkdtemp(join(tmpdir(),'studio-media-'));
 try{await mkdir(join(root,'a2'));await writeFile(join(root,'a2','clip.mp4'),'abc');await writeFile(join(root,'a2','clip.srt'),'text');await symlink(join(root,'a2'),join(root,'alias'));const scan=await scanStoryMedia(root);assert.equal(scan.complete,true);assert.deepEqual(scan.files.map(f=>f.path).sort(),['/media/story/a2/clip.mp4','/media/story/a2/clip.srt']);}
 finally{await rm(root,{recursive:true,force:true})}
});

test('direct publication file check is independent of scan depth and rejects symlinks, wrong types and missing paths',async()=>{
 const root=await mkdtemp(join(tmpdir(),'studio-media-direct-'));
 try{
  const deep=Array.from({length:14},(_,i)=>'d'+i).join('/');
  await mkdir(join(root,deep),{recursive:true});
  await writeFile(join(root,deep,'cover.png'),'fixture');
  await symlink(join(root,deep),join(root,'alias'));
  await symlink(join(root,deep,'cover.png'),join(root,'link.png'));
  assert.equal((await scanStoryMedia(root)).complete,false);
  assert.equal(await verifyStoryMediaFile('/media/story/'+deep+'/cover.png','image',root),true);
  assert.equal(await verifyStoryMediaFile('/media/story/alias/cover.png','image',root),false);
  assert.equal(await verifyStoryMediaFile('/media/story/link.png','image',root),false);
  assert.equal(await verifyStoryMediaFile('/media/story/'+deep+'/cover.png','video',root),false);
  assert.equal(await verifyStoryMediaFile('/media/story/missing.png','image',root),false);
  assert.equal(await verifyStoryMediaFile('/media/story/../cover.png','image',root),false);
 }finally{await rm(root,{recursive:true,force:true})}
});

test('catalog includes published reading illustrations and conservatively marks incomplete references',()=>{
 const reading={documentId:'d1',level:'B1',document:{name:'Reading'},candidate:{paragraphs:['one','two'],illustrations:[{paragraph:1,src:'/media/story/shared.png',alt:'Scene',caption:''}]}};
 const scan={files:[{path:'/media/story/shared.png',kind:'image' as const,bytes:100}],complete:true,notice:''};
 const result=buildMediaCatalog([],[],[],scan,true,[reading]);
 assert.equal(result.readingCount,1);assert.equal(result.items[0].references[0].documentId,'d1');assert.equal(result.items[0].references[0].paragraph,1);assert.equal(result.referenceComplete,true);
 assert.equal(buildMediaCatalog([],[],[],scan,true,[reading],false).referenceComplete,false);
 assert.equal(buildMediaCatalog([],[],[],scan,true,[{...reading,candidate:{paragraphs:[],illustrations:[{}]}}]).referenceComplete,false);
});

test('reading media check validates bounded static image paths before IO',()=>{
 const path='/media/story/a.webp';assert.deepEqual(parseReadingMediaCheck({paths:[path,path]}),[path]);assert.deepEqual(parseReadingMediaCheck({paths:[]}),[]);
 for(const raw of [null,{}, {paths:[1]}, {paths:['/media/story/a.gif']},{paths:['/media/story/../a.png']},{paths:['https://example.com/a.png']},{paths:Array(65).fill(path)}])assert.throws(()=>parseReadingMediaCheck(raw));
});
test('batch reading media check returns independent outcomes',async()=>{
 const root=await mkdtemp(join(tmpdir(),'studio-media-check-'));
 try{await writeFile(join(root,'a.webp'),'fixture');await symlink(join(root,'a.webp'),join(root,'alias.webp'));const paths=parseReadingMediaCheck({paths:['/media/story/a.webp','/media/story/missing.webp','/media/story/alias.webp']});assert.deepEqual((await checkReadingMediaFiles(paths,root)).items.map(x=>x.ok),[true,false,false]);}finally{await rm(root,{recursive:true,force:true})}
});

test('catalog tracks character and scene reference images even without chapter illustrations',()=>{const plan={id:'p1',title:'Travel',tasks:[{level:'B1'}],seriesCanon:{characters:[{name:'Alex',role:'Student',facts:'',referenceImage:'/media/story/alex.webp'}],scenes:[{name:'Station',description:'Red brick',referenceImage:'/media/story/station.webp'}],setting:'',rules:''}};const scan={files:[{path:'/media/story/alex.webp',kind:'image' as const,bytes:100}],complete:true,notice:''};const result=buildMediaCatalog([],[],[],scan,true,[],true,[plan]);assert.equal(result.planCount,1);assert.equal(result.items.find(r=>r.locator.endsWith('alex.webp'))?.references[0].role,'series-character');const scene=result.items.find(r=>r.locator.endsWith('station.webp'));assert.equal(scene?.status,'missing');assert.equal(scene?.references[0].subject,'Station');assert.equal(scene?.references[0].planId,'p1');assert.equal(result.referenceComplete,true);assert.equal(buildMediaCatalog([],[],[],scan,true,[],true,[{...plan,seriesCanon:{bad:true}}]).referenceComplete,false);assert.equal(buildMediaCatalog([],[],[],scan,true,[],true,[plan],false).referenceComplete,false)});

test('style reference appears in catalog as a course dependency',()=>{const plan={id:'p2',title:'Travel',tasks:[{level:'B1'}],seriesCanon:{characters:[],setting:'',rules:'',visual:{style:'Editorial',palette:'',setting:'',referenceImage:'/media/story/style.webp'}}};const result=buildMediaCatalog([],[],[],{files:[],complete:true,notice:''},true,[],true,[plan]);assert.equal(result.items[0].references[0].role,'series-style');assert.equal(result.items[0].references[0].planId,'p2');assert.equal(result.items[0].status,'missing')});
