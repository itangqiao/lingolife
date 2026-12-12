import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { Database } from '../../infrastructure/database';
import { normalizeWord } from '../../shared/normalize';
import { pronunciationSummary } from './ipa-pronunciation';
@Controller('words')
export class PronunciationController {
  constructor(private readonly db:Database){}
  @Get(':id/pronunciations') async read(@Param('id') id:string){
    const word=await this.db.word.findUnique({where:{id},select:{normalized:true,lexemeKey:true}});
    if(!word)throw new NotFoundException('词汇不存在');
    const rows=word.lexemeKey?await this.db.lexemePronunciation.findMany({where:{lexemeKey:word.lexemeKey},orderBy:[{source:{locale:'asc'}},{sourceId:'asc'},{rowNumber:'asc'}],include:{source:true}}):[];
    const exact=rows.filter(row=>normalizeWord(row.headword)===word.normalized);
    const groups=new Map<string,{sourceId:string;locale:string;title:string;version:string;sourceUrl:string;license:string;attribution:string;variants:string[]}>();
    for(const row of exact){
      const source=row.source;
      const group=groups.get(source.id)||{sourceId:source.id,locale:source.locale,title:source.title,version:source.version,sourceUrl:source.sourceUrl,license:source.license,attribution:source.attribution,variants:[]};
      group.variants=[...new Set([...group.variants,...row.ipa])];groups.set(source.id,group);
    }
    return {normalized:word.normalized,groups:[...groups.values()],summary:pronunciationSummary([...groups.values()].map(g=>({locale:g.locale,ipa:g.variants})))};
  }
}
