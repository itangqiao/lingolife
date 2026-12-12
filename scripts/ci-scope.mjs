import {execFileSync} from 'node:child_process';
import {appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

export const allBrowser=['progress','vocabulary','cms','content-import'];
const doc=p=>/^(?:README|AGENTS)\.md$|^docs\/[\w./-]+\.md$/.test(p);
// Explicit allowlist of view-only files; anything else (including API, storage,
// shared UI, router, build scripts, dependency changes and unknown files) is L3.
const localViews={
  progress: /^apps\/web\/src\/features\/(?:progress|home)\/(?:pages|components)\/[^/]+\.(?:vue|css)$/,
  vocabulary: /^apps\/web\/src\/features\/(?:breadth|collocations|curation|vocabulary|wordbooks|learning|training|immersion|reading|story)\/(?:pages|components)\/[^/]+\.(?:vue|css)$/,
  cms: /^apps\/web\/src\/features\/studio\/(?:pages|components)\/[^/]+\.(?:vue|css)$/
};
const browserScript={
  'apps/web/scripts/progress-browser.mjs':['progress'],
  'apps/web/scripts/vocabulary-center-browser.mjs':['vocabulary'],
  'apps/web/scripts/cms-catalog-browser.mjs':['cms'],
  'apps/web/scripts/content-import-browser.mjs':['content-import']
};
export const full=()=>({level:'L3',api:true,web:true,browser:[...allBrowser]});
export function classify(paths,{force=false}={}){
  if(force||!Array.isArray(paths)||!paths.length)return full();
  const changed=paths.filter(p=>!doc(p));
  if(!changed.length)return {level:'L1',api:false,web:false,browser:[]};
  const browser=new Set();
  let viewOnly=true;
  for(const p of changed){
    if(Object.hasOwn(browserScript,p)){browserScript[p].forEach(x=>browser.add(x));viewOnly=false;continue;}
    // Shared dialogs, destructive operations, security and data semantics are never scoped down.
    if(/(?:Dialog|Backup|Restore|Import|Publish|Governance|ReviewEditor|Security|Auth|Migration|Delete)/i.test(p))return full();
    if(localViews.progress.test(p)){browser.add('progress');}
    else if(localViews.vocabulary.test(p)){allBrowser.forEach(x=>browser.add(x));}
    else if(localViews.cms.test(p)){allBrowser.forEach(x=>browser.add(x));}
    else return full();
    if(!p.endsWith('.css'))viewOnly=false;
  }
  return {level:viewOnly?'L1':'L2',api:false,web:true,browser:allBrowser.filter(x=>browser.has(x))};
}
export function resolvePlan(event){
  if(event!=='pull_request')return { ...full(), base:'' };
  try{
    const git=(...a)=>execFileSync('git',a,{encoding:'utf8',maxBuffer:16*1024*1024}).trim();
    const base=git('rev-parse','HEAD^1');
    const parents=git('show','-s','--format=%P','HEAD').split(' ');
    if(parents.length!==2||parents[0]!==base)return {...full(),base:''};
    const paths=execFileSync('git',['diff','--name-only','--no-renames','-z',base,'HEAD'],{encoding:'utf8',maxBuffer:16*1024*1024}).split('\0').filter(Boolean);
    return {...classify(paths),base};
  }catch(error){console.warn('Unable to classify changes; full validation:',error.message);return {...full(),base:''};}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const plan=resolvePlan(process.env.GITHUB_EVENT_NAME);
  console.log(JSON.stringify(plan));
  if(!process.env.GITHUB_OUTPUT)throw Error('GITHUB_OUTPUT required');
  appendFileSync(process.env.GITHUB_OUTPUT,Object.entries({...plan,browser:plan.browser.join(',')}).map(([k,v])=>k+'='+v+'\n').join(''));
}
