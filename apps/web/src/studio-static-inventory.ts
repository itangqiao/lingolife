import {challenges} from './challenge-data';
import {scenes as journeyScenes,spatialStages} from './journey-data';
import {levels as explorationLevels,sites as explorationSites,clues as explorationClues} from './exploration';
import {cast as nightCharacters,scenes as nightScenes} from './exploration-night';
import {greyhavenArt} from './greyhaven-art';
import {caseFiles,caseLevels} from './case-content';
import {studioLibraryKey,decodeStudioLibrary} from './studio-library';

export type StudioClientCountRow={id:string;label:string;total:number|null;note?:string};

export function studioFrontendStaticInventory():StudioClientCountRow[]{
 return [
  {id:'challengeModules',label:'常规挑战',total:challenges.length},
  {id:'challengeQuestions',label:'常规挑战题目',total:challenges.reduce((n,item)=>n+item.questions.length,0)},
  {id:'caseFiles',label:'证据调查案件',total:Object.keys(caseFiles).length},
  {id:'journeyScenes',label:'经典人生模拟场景',total:journeyScenes.length},
  {id:'spatialStages',label:'方位描述关卡',total:spatialStages.length},
  {id:'explorationLevels',label:'灰港探索等级',total:explorationLevels.length},
  {id:'explorationSites',label:'灰港探索地点',total:explorationSites.length},
  {id:'explorationClues',label:'灰港探索线索',total:Object.values(explorationClues).reduce((n,items)=>n+items.length,0)},
  {id:'nightScenes',label:'灰港夜故事场景',total:nightScenes.length},
  {id:'nightChoices',label:'灰港夜故事回应选项',total:nightScenes.reduce((n,scene)=>n+scene.choices.length,0)},
  {id:'nightCharacters',label:'灰港夜故事人物',total:nightCharacters.length},
  {id:'greyhavenIllustrations',label:'灰港场景插画映射',total:Object.keys(greyhavenArt).length}
 ];
}

export function studioBrowserLibraryInventory(raw:string|null):StudioClientCountRow[]{
 try{
  const library=decodeStudioLibrary(raw);
  const note='当前浏览器 localStorage；只统计数量，不上传候选正文。';
  return [
   {id:'creationSessions',label:'本机创作会话',total:library.sessions.length,note},
   {id:'candidateAssets',label:'本机候选资产',total:library.assets.length,note}
  ];
 }catch{
  const note='本机资料库无法读取；保留原始缓存，数量暂不可验证。';
  return [
   {id:'creationSessions',label:'本机创作会话',total:null,note},
   {id:'candidateAssets',label:'本机候选资产',total:null,note}
  ];
 }
}

export function readStudioClientInventory(){
 const frontendStatic=studioFrontendStaticInventory();
 let browserLocal:StudioClientCountRow[];
 try{
  browserLocal=typeof window==='undefined'
   ?studioBrowserLibraryInventory('{invalid}')
   :studioBrowserLibraryInventory(window.localStorage.getItem(studioLibraryKey));
 }catch{
  browserLocal=studioBrowserLibraryInventory('{invalid}');
 }
 return {frontendStatic,browserLocal};
}
