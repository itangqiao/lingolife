import test from 'node:test';
import assert from 'node:assert/strict';
import {applySeriesImageBatch} from '../src/features/studio/media/model/studio-series-image-apply.ts';
import {auditSeriesCanon} from '../src/features/studio/reading/model/studio-series-canon-rules.ts';
const paragraphs=['Alex walks through the market every morning and buys fresh fruit for his family before going to work.','He enjoys speaking with the friendly people who sell apples and oranges at the busy market.'];
const raw={format:1,mode:'reading',level:'A2',title:'Market',paragraphs,vocabulary:[{text:'market',meaning:'市场'}],mainIdea:'Daily life',questions:[{prompt:'Where?',options:['Market','Home'],answer:0,explanation:'Market'},{prompt:'What?',options:['Fruit','Books'],answer:0,explanation:'Fruit'}],extra:'preserve'};
const asset={id:'batch-asset:a',sessionId:'batch-session:a',turnIndex:1,mode:'reading',level:'A2',title:'Market',content:JSON.stringify(raw),updatedAt:'2026-12-10T00:00:00Z'};
const library={version:1,sessions:[],assets:[asset]};
const rows=auditSeriesCanon(null,[{id:'a',ordinal:0,title:'Market',status:'succeeded',original:paragraphs,published:null}]);
const batch={rows,checks:[],picks:[{id:'a',image:{paragraph:0,src:'/media/story/market.webp',alt:'A market',caption:''}}]};
test('apply only changes illustrations and preserves source',()=>{const next=applySeriesImageBatch(library,batch,asset.updatedAt);assert.deepEqual(JSON.parse(next.assets[0].content),{...raw,illustrations:[batch.picks[0].image]});assert.equal(library.assets[0].content,asset.content)});
test('reject changed candidate and invalid alt without mutation',()=>{assert.throws(()=>applySeriesImageBatch({...library,assets:[{...asset,content:JSON.stringify({...raw,paragraphs:[paragraphs[0]+' Changed.',paragraphs[1]]})}]},batch,asset.updatedAt));assert.throws(()=>applySeriesImageBatch(library,{...batch,picks:[{id:'a',image:{...batch.picks[0].image,alt:''}}]},asset.updatedAt));assert.equal(library.assets[0].content,asset.content)});

import {syncSeriesCandidateImages} from '../src/features/studio/media/model/studio-series-image-sync.ts';
test('saved local images override original candidate associations, never published evidence',()=>{
 const next=applySeriesImageBatch(library,batch,asset.updatedAt);
 const synced=syncSeriesCandidateImages(rows,next.assets);
 assert.equal(synced[0].localState,'local');assert.deepEqual(synced[0].images,[batch.picks[0].image]);
 assert.equal(syncSeriesCandidateImages([{...rows[0],source:'published'}],next.assets)[0].images.length,0);
 assert.equal(syncSeriesCandidateImages(rows,[{...asset,content:JSON.stringify({...raw,paragraphs:[paragraphs[0]+' Changed.',paragraphs[1]]})}])[0].localState,'conflict');
});
test('failure on second candidate preserves entire original library',()=>{
 const second={...rows[0],id:'missing',ordinal:1};
 assert.throws(()=>applySeriesImageBatch(library,{...batch,rows:[...rows,second],picks:[...batch.picks,{id:'missing',image:{...batch.picks[0].image,src:'/media/story/another.webp'}}]},asset.updatedAt));
 assert.equal(library.assets[0].content,asset.content);
});
