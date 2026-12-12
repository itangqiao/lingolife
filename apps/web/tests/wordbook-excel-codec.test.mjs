import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {previewSheet,validateExcelSize,validateImport} from '../src/features/wordbooks/model/importEntries.ts';

for(const bookType of ['xlsx','biff8']){
  test('real '+bookType+' workbook preserves bilingual vocabulary import and first-sheet semantics',()=>{
    const workbook=XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook,XLSX.utils.aoa_to_sheet([
      ['词性','音标','英文','意思','示例'],
      ['v.','/pleɪ/','play','玩','a, "b"\nc'],
      ['n.','','PLAY','duplicate',''],
      ['adj.','','blue','蓝色','The sky is blue.']
    ]),'Words');
    XLSX.utils.book_append_sheet(workbook,XLSX.utils.aoa_to_sheet([['word'],['ignored']]),'Ignored');
    const bytes=XLSX.write(workbook,{bookType,type:'array'});
    validateExcelSize(bytes.byteLength);
    const imported=XLSX.read(bytes,{type:'array',cellDates:false});
    const sheet=imported.Sheets[imported.SheetNames[0]];
    const entries=previewSheet(XLSX.utils.sheet_to_json(sheet,{header:1,defval:'',raw:false}));
    validateImport(entries);
    assert.deepEqual(entries,[
      {text:'play',part:'v.',phonetic:'/pleɪ/',meaning:'玩',example:'a, "b"\nc'},
      {text:'blue',part:'adj.',phonetic:'',meaning:'蓝色',example:'The sky is blue.'}
    ]);
  });
}
