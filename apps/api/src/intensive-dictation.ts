export type AlignmentKind='match'|'missing'|'extra'|'substitution';
export type Alignment={kind:AlignmentKind;expected?:string;actual?:string};
export function speechTokens(text:string){
  return text.normalize('NFKC').replace(/[’‘]/gu,"'").toLocaleLowerCase('en-US').match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*/gu)||[];
}
export function compareSpeech(reference:string,transcript:string){
  const expected=speechTokens(reference),actual=speechTokens(transcript);
  if(!expected.length||!actual.length)return null;
  // Bound memory/CPU on user-entered text. Align the whole utterance rather
  // than comparing indices so a single missing word does not shift every match.
  if(expected.length>200||actual.length>200)return null;
  const n=expected.length,m=actual.length;
  const dp=Array.from({length:n+1},()=>Array<number>(m+1).fill(0));
  for(let i=0;i<=n;i++)dp[i][0]=i;
  for(let j=0;j<=m;j++)dp[0][j]=j;
  for(let i=1;i<=n;i++)for(let j=1;j<=m;j++){
    dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+Number(expected[i-1]!==actual[j-1]));
  }
  const alignment:Alignment[]=[];let i=n,j=m;
  while(i||j){
    if(i&&j&&expected[i-1]===actual[j-1]&&dp[i][j]===dp[i-1][j-1]){
      alignment.push({kind:'match',expected:expected[--i],actual:actual[--j]});
    }else if(i&&j&&dp[i][j]===dp[i-1][j-1]+1){
      alignment.push({kind:'substitution',expected:expected[--i],actual:actual[--j]});
    }else if(i&&dp[i][j]===dp[i-1][j]+1){
      alignment.push({kind:'missing',expected:expected[--i]});
    }else{
      alignment.push({kind:'extra',actual:actual[--j]});
    }
  }
  alignment.reverse();
  const count=(kind:AlignmentKind)=>alignment.filter(item=>item.kind===kind).length;
  const matches=count('match'),missing=count('missing'),extra=count('extra'),substitutions=count('substitution');
  return {alignment,matches,missing,extra,substitutions,expectedCount:n,actualCount:m,wordErrorRate:(missing+extra+substitutions)/n};
}

export function gradeDictation(reference:string,response:string){
 const expected=speechTokens(reference),actual=speechTokens(response);
 if(!expected.length||expected.length>200||actual.length>200||response.length>4000)return null;
 if(!actual.length)return {alignment:expected.map(word=>({kind:'missing' as const,expected:word})),matches:0,missing:expected.length,extra:0,substitutions:0,expectedCount:expected.length,actualCount:0,wordErrorRate:1};
 return compareSpeech(reference,response);
}
export function dictationOrder<T extends {index:number}>(turns:readonly T[],recent:readonly {turnIndex:number;errors:number}[]){
 const latest=new Map<number,number>();
 for(const row of recent)if(!latest.has(row.turnIndex))latest.set(row.turnIndex,row.errors);
 const rank=(index:number)=>!latest.has(index)?1:latest.get(index)!>0?0:2;
 return [...turns].sort((a,b)=>rank(a.index)-rank(b.index)||a.index-b.index);
}
