export function studioPageState(page:number,pages:number,total:number){
 const count=Number.isFinite(total)?Math.max(0,Math.floor(total)):0;
 const max=Number.isFinite(pages)?Math.max(1,Math.floor(pages)):1;
 const current=Number.isFinite(page)?Math.max(1,Math.floor(page)):1;
 return {page:current,pages:max,total:count,canPrev:current>1,canNext:count>0&&current<max};
}
