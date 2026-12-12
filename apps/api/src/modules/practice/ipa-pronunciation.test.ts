import test from 'node:test';
import assert from 'node:assert/strict';
import { parseIpa, matchIpaRows, pronunciationSummary, readIpaSource, pronunciationSources } from './ipa-pronunciation';

test('parse original tab-separated IPA data, variants and source row numbers',()=>{
  const result=parseIpa("'bout\t/ˈbaʊt/\nrecord\t/ˈrɛkərd/, /rɪˈkɔrd/, /ˈrɛkərd/\ninvalid\tplain text\n\n");
  assert.equal(result.skipped,1);
  assert.deepEqual(result.rows,[{rowNumber:1,headword:"'bout",ipa:['/ˈbaʊt/']},{rowNumber:2,headword:'record',ipa:['/ˈrɛkərd/','/rɪˈkɔrd/']}]);
});
test('match exact headword with case normalization, preserve variants, skip ambiguous or unrelated words',()=>{
  const {rows}=parseIpa("record\t/ˈrɛkərd/\nrecorded\t/rɪˈkɔrdɪd/\n");
  assert.deepEqual(matchIpaRows(rows,[{normalized:'record',text:'Record'}]).map(x=>x.lexemeKey),['record']);
  assert.deepEqual(matchIpaRows(rows,[{normalized:'one',text:'Record'},{normalized:'two',text:'record'}]),[]);
});
test('summary keeps UK and US labels and all variants without truncation',()=>{
  assert.equal(pronunciationSummary([{locale:'en-US',ipa:['/a/','/b/']},{locale:'en-GB',ipa:['/c/']},{locale:'en-US',ipa:['/a/']}]),'UK /c/; US /a/, /b/');
  assert.equal(pronunciationSummary([{locale:'en-US',ipa:['/'+ 'a'.repeat(200)+'/']}]),'');
  assert.equal(pronunciationSummary([{locale:'fr',ipa:['/a/']}]),'');
});
test('unverified dataset bytes cannot be imported',()=>{
  assert.throws(()=>readIpaSource(Buffer.from('word\t/wɜrd/'),pronunciationSources[0]),/checksum mismatch/);
});
