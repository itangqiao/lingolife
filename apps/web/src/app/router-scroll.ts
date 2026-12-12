export type ScrollPoint={top:number;left:number};
export type ScrollRoute={name?:unknown;path:string;fullPath:string;hash:string};
export type ScrollIntent={kind:'preserve'}|{kind:'top'}|{kind:'anchor';id:string;fallback:boolean}|{kind:'history';point:ScrollPoint};

export function scrollIntent(to:ScrollRoute,from:ScrollRoute,saved:ScrollPoint|null,contextChanged=false):ScrollIntent{
  if(saved)return {kind:'history',point:saved};
  if(to.name==='banks'&&from.name==='banks'&&to.hash===from.hash)return {kind:'preserve'};
  if(to.hash)return {kind:'anchor',id:to.hash.slice(1),fallback:to.path!==from.path||contextChanged};
  return !contextChanged&&to.path===from.path&&to.hash===from.hash?{kind:'preserve'}:{kind:'top'};
}

type ScrollEnvironment<T>={
  anchor:(id:string)=>T|null;
  ready:()=>boolean;
  reachable:(point:ScrollPoint)=>boolean;
  cancelled:()=>boolean;
  pause:()=>Promise<void>;
};

export async function resolveScroll<T>(intent:ScrollIntent,env:ScrollEnvironment<T>,maxAttempts=60):Promise<ScrollPoint|{el:T}|false>{
  if(env.cancelled()||intent.kind==='preserve')return false;
  if(intent.kind==='top')return {top:0,left:0};
  for(let i=0;i<=maxAttempts;i++){
    if(env.cancelled())return false;
    if(env.ready()){
      if(intent.kind==='anchor'){
        const el=env.anchor(intent.id);
        if(el)return {el};
      }else if(env.reachable(intent.point))return intent.point;
    }
    if(i<maxAttempts)await env.pause();
  }
  if(env.cancelled())return false;
  if(intent.kind==='history')return intent.point;
  return intent.fallback?{top:0,left:0}:false;
}

// The story reader uses its own paragraph checkpoint for ordinary chapter entry.
// Explicit anchors and browser-history restoration take precedence.
let explicitPath:string|null=null;
let cancelStoryHistory:(()=>void)|undefined;
export function setExplicitScroll(path:string|null,cancelHistory?:(()=>void)){
 explicitPath=path;
 cancelStoryHistory=cancelHistory;
}
// A late chapter response may reveal that saved pixels belong to a superseded edition.
export function discardStoryHistory(path:string){
 if(explicitPath!==path||!cancelStoryHistory)return;
 cancelStoryHistory();
 cancelStoryHistory=undefined;
}
export function hasExplicitScroll(path:string){return explicitPath===path}

export function createNavigationScrollRequest(){
  let pending:{path:string;point:ScrollPoint;token:object}|null=null;
  return {
    request(path:string,point:ScrollPoint){const token={};pending={path,point,token};return token},
    clear(token:object){if(pending?.token===token)pending=null},
    take(path:string){const value=pending;pending=null;return value?.path===path?value.point:null},
  };
}
export const navigationScrollRequest=createNavigationScrollRequest();
