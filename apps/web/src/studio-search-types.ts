export type SearchKind='banks'|'words'|'dictionary'|'senses'|'examples'|'collocations'|'stories'|'reading'|'training'|'assets';
export type SearchHit={id:string;kind:SearchKind;title:string;subtitle:string;excerpt:string;target:{type:'dictionary'|'bank'|'story'|'training'|'word'|'assets'|'reading';id:string;extra?:string}|null};
export type SearchResult={q:string;groups:{kind:SearchKind;items:SearchHit[];limited:boolean}[]};
