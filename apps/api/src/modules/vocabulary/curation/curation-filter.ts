import type { Prisma } from '@prisma/client';

const filters=['all','unbuilt','built','part','meaning','phonetic','example'] as const;
export type CurationFilter=typeof filters[number];
export function parseCurationFilter(value:unknown):CurationFilter|null{
  if(value===undefined)return 'all';
  return typeof value==='string'&&filters.some(filter=>filter===value)?value as CurationFilter:null;
}
export function curationWordWhere(filter:CurationFilter,query:string):Prisma.WordWhereInput{
  const search:Prisma.WordWhereInput=query?{OR:[{text:{contains:query,mode:'insensitive'}},{meaning:{contains:query,mode:'insensitive'}}]}:{};
  switch(filter){
    case 'unbuilt':return {...search,personalSenses:{none:{archivedAt:null}}};
    case 'built':return {...search,personalSenses:{some:{archivedAt:null}}};
    case 'part':case 'meaning':case 'phonetic':case 'example':return {...search,[filter]:''};
    default:return search;
  }
}
