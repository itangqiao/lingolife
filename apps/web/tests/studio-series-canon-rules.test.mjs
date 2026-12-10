import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSeriesCanon,canonInstruction,auditSeriesCanon,buildSeriesImageBrief,summarizeSeriesImages,buildSeriesImageQueue} from '../src/studio-series-canon-rules.ts';
const raw={characters:[{name:' Alex ',role:'Developer',facts:'New in town'},{name:'Mia',role:'Colleague',facts:''}],setting:'City',rules:'Keep the timeline coherent'};
test('canon validates and trims roster; duplicate or oversized entries rejected',()=>{
 const c=normalizeSeriesCanon(raw);assert.equal(c.characters[0].name,'Alex');assert.match(canonInstruction(c),/Developer/);
 assert.throws(()=>normalizeSeriesCanon({...raw,characters:[raw.characters[0],{...raw.characters[0],name:'ＡＬＥＸ'}]}));
 assert.throws(()=>normalizeSeriesCanon({...raw,characters:[{name:'',role:'Worker',facts:''}]}));
 assert.throws(()=>normalizeSeriesCanon({characters:[],setting:'',rules:''}));
 assert.throws(()=>normalizeSeriesCanon({...raw,rules:'x'.repeat(301)}));
});
test('names use exact boundary matching, latest publication is independent from original',()=>{
 const c=normalizeSeriesCanon(raw),rows=auditSeriesCanon(c,[{id:'a',ordinal:0,title:'One',status:'succeeded',original:['Alex and Mia.'],published:{documentId:'d',paragraphs:['Alexander met Alex. Alex’s bag.']}}]);
 assert.equal(rows[0].bodyChanged,true);assert.equal(rows[0].source,'published');assert.deepEqual(rows[0].characters,[{name:'Alex',mentions:2},{name:'Mia',mentions:0}]);
});
test('upstream edits flag later chapters; missing evidence and whitespace-only revisions are distinct',()=>{
 const rows=auditSeriesCanon(null,[{id:'c',ordinal:2,title:'Three',status:'pending',original:null,published:null},{id:'a',ordinal:0,title:'One',status:'succeeded',original:['First.'],published:{documentId:'a',paragraphs:['Changed.']}},{id:'b',ordinal:1,title:'Two',status:'succeeded',original:['A   sentence.'],published:{documentId:'b',paragraphs:[' A sentence. ']}}]);
 assert.equal(rows[1].bodyChanged,false);assert.deepEqual(rows[1].upstreamRevisions,[1]);assert.deepEqual(rows[2].upstreamRevisions,[1]);assert.equal(rows[2].bodyChanged,null);assert.equal(rows[2].source,'unavailable');
});

test('visual canon is optional, normalized and included in instructions',()=>{const old=normalizeSeriesCanon(raw);assert.equal('visual' in old,false);const c=normalizeSeriesCanon({...raw,characters:[{...raw.characters[0],appearance:' Short hair ',wardrobe:'Blue coat'}],visual:{style:' Editorial ',palette:'Warm',setting:'City streets'}});assert.equal(c.characters[0].appearance,'Short hair');assert.equal(c.visual.style,'Editorial');assert.match(canonInstruction(c),/Blue coat/);assert.deepEqual(normalizeSeriesCanon({...raw,visual:{style:'',palette:'',setting:''}}),old);assert.throws(()=>normalizeSeriesCanon({...raw,visual:{style:'x'.repeat(121),palette:'',setting:''}}));});

test('character reference image is optional and restricted to safe local static paths',()=>{const referenceImage='/media/story/series/alex.webp';const c=normalizeSeriesCanon({...raw,characters:[{...raw.characters[0],referenceImage}]});assert.equal(c.characters[0].referenceImage,referenceImage);assert.equal('referenceImage' in normalizeSeriesCanon({...raw,characters:[{...raw.characters[0],referenceImage:''}]}).characters[0],false);for(const path of ['https://example.com/a.png','/media/story/../a.png','/media/story/a.svg'])assert.throws(()=>normalizeSeriesCanon({...raw,characters:[{...raw.characters[0],referenceImage:path}]}));});

test('image brief uses selected paragraph and only explicitly named characters',()=>{
 const c=normalizeSeriesCanon({...raw,characters:[{...raw.characters[0],appearance:'Short hair',referenceImage:'/media/story/alex.webp'},raw.characters[1]],visual:{style:'Editorial',palette:'Warm',setting:'City'}});
 const b=buildSeriesImageBrief(c,'Chapter 1',['Mia waits.','Alex walks.'],2);
 assert.match(b.prompt,/Alex walks/);assert.match(b.prompt,/Short hair/);assert.match(b.prompt,/Editorial/);assert.doesNotMatch(b.prompt,/Mia waits/);assert.deepEqual(b.references,[{name:'Alex',path:'/media/story/alex.webp'}]);assert.throws(()=>buildSeriesImageBrief(c,'Chapter',[],0));
});

test('image coverage uses selected evidence and distinguishes unavailable chapters',()=>{
 const image={paragraph:0,src:'/media/story/cover.webp',alt:'Cover',caption:''};
 const rows=auditSeriesCanon(null,[
 {id:'a',ordinal:0,title:'One',status:'succeeded',original:['First'],originalImages:[image],published:{documentId:'d',paragraphs:['Updated'],images:[]}},
 {id:'b',ordinal:1,title:'Two',status:'succeeded',original:['Second'],originalImages:[image],published:null},
 {id:'c',ordinal:2,title:'Three',status:'succeeded',original:['Third'],originalImages:[image],published:null},
 {id:'d',ordinal:3,title:'Four',status:'pending',original:null,published:null}]);
 const s=summarizeSeriesImages(rows);assert.equal(s.eligible,3);assert.equal(s.illustrated,2);assert.equal(s.covers,2);assert.equal(s.unavailable,1);assert.deepEqual(s.missing.map(x=>x.id),['a']);assert.deepEqual(s.reused,[{path:image.src,chapters:[2,3]}]);
});

test('batch queue respects existing pictures, target and missing evidence',()=>{
 const image={paragraph:0,src:'/media/story/cover.webp',alt:'Cover',caption:''};
 const rows=auditSeriesCanon(null,[{id:'a',ordinal:0,title:'One',status:'succeeded',original:['a','b','c'],originalImages:[image],published:null},{id:'b',ordinal:1,title:'Two',status:'succeeded',original:['a','b'],published:null},{id:'c',ordinal:2,title:'Three',status:'pending',original:null,published:null}]);
 assert.deepEqual(buildSeriesImageQueue(rows,2).map(t=>[t.id,t.slot]),[['a',3],['b',0],['b',2]]);
 assert.equal(buildSeriesImageQueue(rows,1).length,1);assert.throws(()=>buildSeriesImageQueue(rows,5));
});

test('scene reference survives normalization and is attached to every scene brief',()=>{const path='/media/story/city.webp';const c=normalizeSeriesCanon({...raw,visual:{style:'',palette:'',setting:'',referenceImage:path}});assert.equal(c.visual.referenceImage,path);assert.deepEqual(buildSeriesImageBrief(c,'One',['A city.'],1).references,[{name:'Scene reference',path}]);assert.throws(()=>normalizeSeriesCanon({...raw,visual:{style:'',palette:'',setting:'',referenceImage:'https://example.com/city.png'}}));});

test('missing file repair remains eligible even when target is already met',()=>{const image={paragraph:0,src:'/media/story/missing.webp',alt:'Cover',caption:''};const rows=auditSeriesCanon(null,[{id:'a',ordinal:0,title:'One',status:'succeeded',original:['First','Second'],originalImages:[image],published:null}]);assert.equal(buildSeriesImageQueue(rows,1).length,0);const queue=buildSeriesImageQueue(rows,1,[image.src]);assert.equal(queue.length,1);assert.equal(queue[0].slot,0);assert.equal(queue[0].replaceSrc,image.src);});
