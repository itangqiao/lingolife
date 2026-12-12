import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseEntries, previewText, previewSheet, validateExcelSize, validateImport,
} from '../src/features/wordbooks/model/importEntries.ts';

test('TXT and JSON normalize whitespace and keep the first occurrence and spelling', () => {
  const expected = [{ text: 'New York' }, { text: 'Berlin' }];
  assert.deepEqual(previewText('\uFEFF New\t York \r\n\nnew YORK\nBerlin', 'txt'), expected);
  assert.deepEqual(previewText('["New York",null,{"word":"new york"},"Berlin"]', 'json'), expected);
});

test('CSV, Excel rows and JSON aliases yield identical fields with quoted newlines', () => {
  const entry = { text: 'play', part: 'v.', phonetic: '/pleɪ/', meaning: '玩', example: 'a, "b"\nc' };
  const csv = '\uFEFF  POS ,IPA,词条,Translation,sentence\r\nv.,/pleɪ/,play,玩,"a, ""b""\nc"\r\n';
  assert.deepEqual(previewText(csv, 'csv'), [entry]);
  assert.deepEqual(previewSheet([['词性', '音标', '英文', '意思', '示例'],
    ['v.', '/pleɪ/', 'play', '玩', entry.example]]), [entry]);
  const json = { words: [{ 单词: 'play', pos: 'v.', ipa: '/pleɪ/', 释义: '玩', 例句: entry.example }] };
  assert.deepEqual(previewText(JSON.stringify(json), 'json'), [entry]);
});

test('headerless rows are positional, but partial headers do not invent missing fields', () => {
  assert.deepEqual(previewSheet([[7, '七', 'seven', null]]),
    [{ text: '7', meaning: '七', example: 'seven', part: '', phonetic: '' }]);
  assert.deepEqual(parseEntries('term,pronunciation\nhello,IPA', 'csv'),
    [{ text: 'hello', meaning: '', example: '', part: '', phonetic: 'IPA' }]);
});

test('format-specific errors and the separate submission guard are preserved', () => {
  assert.throws(() => previewText(' ', 'txt'), /请先选择文件或粘贴词表/);
  assert.throws(() => previewText('a,"oops', 'csv'), /CSV 引号未闭合/);
  assert.throws(() => previewText('{"words":1}', 'json'), /JSON 须为数组或包含 words 数组/);
  assert.throws(() => previewText('{', 'json'), SyntaxError);
  assert.throws(() => previewText('[]', 'json'), /没有有效词汇/);
  assert.throws(() => previewSheet([['单词']]), /首个工作表中没有识别到词汇/);
  assert.throws(() => validateImport([]), /请输入 1 至 5000 个有效词汇/);
});

test('20 MiB allowed, 5000 unique entries allowed, the next distinct entry is rejected', () => {
  validateExcelSize(20 * 1024 * 1024);
  assert.throws(() => validateExcelSize(20 * 1024 * 1024 + 1), /Excel 文件超过 20 MB，请拆分后导入/);
  const rows = Array.from({ length: 5000 }, (_, i) => ['sample' + i]);
  const accepted = previewSheet([...rows, ['SAMPLE0']]);
  assert.equal(accepted.length, 5000);
  validateImport(accepted);
  const excess = [...rows, ['extra']];
  assert.throws(() => previewSheet(excess), /单次最多导入 5000 词，请分批导入/);
  assert.throws(() => previewText(excess.join('\n'), 'txt'), /单次最多导入 5000 词，请分批导入/);
  assert.throws(() => validateImport(parseEntries(excess.join('\n'), 'txt')), /请输入 1 至 5000 个有效词汇/);
});
