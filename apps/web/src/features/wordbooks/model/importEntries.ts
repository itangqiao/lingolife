export type Entry = {
  text: string;
  meaning?: string;
  part?: string;
  phonetic?: string;
  example?: string;
};

const maxEntries = 5000;

export function validateExcelSize(size: number) {
  if (size > 20 * 1024 * 1024) throw new Error('Excel 文件超过 20 MB，请拆分后导入');
}

export function validateImport(entries: Entry[]) {
  if (!entries.length || entries.length > maxEntries) throw new Error('请输入 1 至 5000 个有效词汇');
}

function preview(entries: Entry[], emptyMessage: string) {
  if (!entries.length) throw new Error(emptyMessage);
  if (entries.length > maxEntries) throw new Error('单次最多导入 5000 词，请分批导入');
  return entries;
}

function csvRows(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n') {
      row.push(field.replace(/\r$/, ''));
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (quoted) throw new Error('CSV 引号未闭合');
  if (field || row.length) {
    row.push(field.replace(/\r$/, ''));
    rows.push(row);
  }
  return rows;
}

function entriesFromRows(rows: string[][]): Entry[] {
  const header = rows[0]?.map(cell => cell.trim().toLowerCase()) || [];
  const column = (...aliases: string[]) => header.findIndex(cell => aliases.includes(cell));
  const word = column('word', 'text', 'term', 'vocabulary', '单词', '词汇', '英文', '词条');
  const meaning = column('meaning', 'definition', 'translation', '释义', '中文', '意思');
  const example = column('example', 'sentence', '例句', '示例');
  const part = column('part', 'pos', 'part of speech', '词性');
  const phonetic = column('phonetic', 'ipa', 'pronunciation', '音标');
  const hasHeader = [word, meaning, example, part, phonetic].some(index => index >= 0);
  return (hasHeader ? rows.slice(1) : rows).map(row => ({
    text: row[word >= 0 ? word : 0] || '',
    meaning: row[meaning >= 0 ? meaning : (hasHeader ? -1 : 1)] || '',
    example: row[example >= 0 ? example : (hasHeader ? -1 : 2)] || '',
    part: row[part] || '',
    phonetic: row[phonetic] || '',
  }));
}

function normalizeEntries(entries: Entry[]) {
  const seen = new Set<string>();
  return entries.map(entry => ({
    ...entry, text: String(entry.text || '').trim().replace(/\s+/gu, ' '),
  })).filter(entry => {
    const key = entry.text.toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function jsonEntry(value: unknown): Entry {
  if (typeof value === 'string') return { text: value };
  if (!value || typeof value !== 'object') return { text: '' };
  const item = value as Record<string, unknown>;
  return {
    text: String(item.word ?? item.text ?? item.term ?? item['单词'] ?? ''),
    meaning: String(item.meaning ?? item['释义'] ?? ''),
    example: String(item.example ?? item['例句'] ?? ''),
    part: String(item.part ?? item.pos ?? item['词性'] ?? ''),
    phonetic: String(item.phonetic ?? item.ipa ?? item['音标'] ?? ''),
  };
}

export function parseEntries(source: string, format: string): Entry[] {
  const text = source.replace(/^\uFEFF/, '').trim();
  if (!text) throw new Error('请先选择文件或粘贴词表');
  if (format === 'json') {
    const data = JSON.parse(text);
    const list = Array.isArray(data) ? data : data.words;
    if (!Array.isArray(list)) throw new Error('JSON 须为数组或包含 words 数组');
    return normalizeEntries(list.map(jsonEntry));
  }
  if (format === 'csv') return normalizeEntries(entriesFromRows(csvRows(text)));
  return normalizeEntries(text.split(/\r?\n/).map(line => ({ text: line })));
}

export function previewText(source: string, format: string) {
  return preview(parseEntries(source, format), '没有有效词汇');
}

export function previewSheet(rows: unknown[][]) {
  const cells = rows.map(row => row.map(cell => String(cell ?? '')));
  return preview(normalizeEntries(entriesFromRows(cells)), '首个工作表中没有识别到词汇');
}
