import test from 'node:test';
import assert from 'node:assert/strict';
import { parseReadingIllustrations, safeIllustrationPath } from '../src/shared/learning/reading/illustrations.ts';
import { readingPieces } from '../src/features/reading/model/reading-pieces.ts';
import { removeIllustratedParagraph } from '../src/features/studio/reading/model/illustrated-paragraphs.ts';
const img=(paragraph,src='/media/story/a.webp')=>({paragraph,src,alt:'A city',caption:''});
test('valid static local images only, bounded distinct slots and required alt text',()=>{
 assert.deepEqual(parseReadingIllustrations([img(2),img(0)],2),[img(0),img(2)]);
 for(const src of ['https://example.com/a.png','/media/story/../a.png','/media/story/%2e/a.png','/media/story/a.svg','/media/story/a.gif','/media/story/a.png?x','/media/story/a\\b.png'])assert.equal(safeIllustrationPath(src),false);
 assert.throws(()=>parseReadingIllustrations([img(1),img(1)],2));assert.throws(()=>parseReadingIllustrations([img(3)],2));assert.throws(()=>parseReadingIllustrations([{...img(1),alt:' '}],2));
 assert.deepEqual(parseReadingIllustrations(undefined,2),[]);
});
test('inline illustrations preserve exact text and original token indices across page boundaries',()=>{
 const paragraphs=['Alex walked.','“Mia waited.”','The end.'],text=paragraphs.join('\n\n'),candidate={paragraphs,illustrations:[img(0),img(1),img(2)]};
 const split=s=>s.split(/([A-Za-z]+(?:['’-][A-Za-z]+)*)/g);
 const offset=paragraphs[0].length+2,first=split(text.slice(0,offset)),second=split(text.slice(offset));
 const a=readingPieces(text,first,0,candidate),b=readingPieces(text,second,offset,candidate);
 assert.equal(a.filter(p=>p.kind==='image').length,2);assert.equal(b.filter(p=>p.kind==='image').length,1);
 for(const [pieces,segments] of [[a,first],[b,second]]){assert.equal(pieces.filter(p=>p.kind!=='image').map(p=>p.text).join(''),segments.join(''));assert.deepEqual(pieces.filter(p=>p.kind==='word').map(p=>[p.index,p.text]),segments.flatMap((text,i)=>i%2?[[i,text]]:[]))}
 assert.equal(readingPieces(text+'changed',first,0,candidate).some(p=>p.kind==='image'),false);
});
test('paragraph removal protects attached pictures and shifts later slots',()=>{
 assert.throws(()=>removeIllustratedParagraph([img(1)],0));assert.deepEqual(removeIllustratedParagraph([img(0),img(3)],1),[img(0),img(2)]);
});
