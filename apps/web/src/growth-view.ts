export const growthViews=[{id:'overview',label:'学习概览',hash:'#growth-overview'},{id:'map',label:'词汇地图',hash:'#growth-map'},{id:'review',label:'每日与周复盘',hash:'#growth-review'},{id:'trend',label:'成长趋势',hash:'#growth-trend'},{id:'reading',label:'阅读能力',hash:'#growth-reading'}] as const;
export type GrowthView=typeof growthViews[number]['id'];
export function growthViewForHash(hash:string):GrowthView{
 if(hash==='#learning-roadmap')return 'overview';
 if(hash==='#vocabulary-ability')return 'map';
 if(hash==='#daily-learning-review'||hash==='#weekly-learning-review')return 'review';
 return growthViews.find(v=>v.hash===hash)?.id??'overview';
}

// Keep visited panes mounted to preserve filters, open details and in-progress UI state.
export function visitGrowthView(visited:readonly GrowthView[],next:GrowthView):readonly GrowthView[]{
 return visited.includes(next)?visited:[...visited,next];
}
// The roadmap and review/efficiency panels consume reading evidence as well.
export function needsReadingGrowth(view:GrowthView){return view!=='map'}
