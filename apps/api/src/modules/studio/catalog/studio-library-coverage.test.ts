import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {readingPassages} from '../../reading/materials/reading-lab-content';
import {createReadingLabPassageEnvelope} from '../../reading/materials/reading-lab-publication-contract';
import {readLibraryCoverageEvidence} from './studio-library-coverage';
import {prioritizeCoverageGaps} from './studio-library-coverage-rules';

test('published independent Lab snapshots contribute body evidence without inventing listed vocabulary or counting revisions twice',async()=>{
 const id='cms:12345678-1234-4123-8123-123456789abc';
 const passage={...readingPassages[0],id,paragraphs:['Emma studies English after work.']};
 const revised={...passage,title:'Revised fixture'};
 const rows=[passage,revised].map((p,i)=>{
  const candidate=createReadingLabPassageEnvelope(p);
  return {assetId:'lab:'+id,documentId:'doc-'+i,level:p.level,digest:candidate.digest,candidate};
 });
 const corrupt={...rows[0],documentId:'corrupt',digest:'0'.repeat(64)};
 const db={studioReadingPublication:{findMany:async()=>[...rows,corrupt]},studioBatchTask:{findMany:async()=>[]}} as unknown as Parameters<typeof readLibraryCoverageEvidence>[0];
 const words=[{id:'english',text:'English',meaning:'英语',mastery:'NEW'},{id:'missing',text:'garden',meaning:'花园',mastery:'NEW'}];
 const evidence=await readLibraryCoverageEvidence(db,words);
 assert.equal(evidence.publicationCount,2);
 assert.equal(evidence.assetCount,1);
 assert.equal(evidence.invalidPublications,1);
 assert.deepEqual(evidence.metrics.get('english'),{bodyAssets:1,listedAssets:0,generated:false,matchable:true});
 assert.equal(evidence.metrics.get('missing')?.bodyAssets,0);
 assert.deepEqual(prioritizeCoverageGaps(words,evidence.metrics).map(w=>w.id),['missing','english']);
});
