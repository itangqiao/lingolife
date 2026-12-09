export type ReadingNode={id:string;parent:string|null;start:number;end:number;label:string;note:string};
export type ReadingAnalysis={core:string;translation:string;chunks:string[];nodes:ReadingNode[]};
export function readingLayers(analysis:ReadingAnalysis){
 const depth=new Map<string,number>(),nodes=analysis.nodes.map(node=>{
  const level=node.parent===null?0:(depth.get(node.parent)??-1)+1;
  depth.set(node.id,level);
  return {...node,depth:level,text:analysis.chunks.slice(node.start,node.end).join('').trim()};
 });
 return {nodes:nodes.sort((a,b)=>a.depth-b.depth||a.start-b.start||a.end-b.end),maxDepth:Math.max(0,...depth.values())};
}
