// Fixture-only browser acceptance. No API/DB startup or personal data access.
import { execFileSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { access, mkdir, mkdtemp, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const web = fileURLToPath(new URL('../', import.meta.url));
const root = resolve(web, '../..');
const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const mode = args[0] ?? 'progress';
const ci = mode === 'ci';
const includeImport = args.includes('--content-import');
const allowed = ['doctor','progress','vocabulary','cms','content-import','world-handoff','ci'];
if (!allowed.includes(mode) || args.length > (includeImport ? 2 : 1) ||
    (args.length > 1 && (!ci || args[1] !== '--content-import')) ||
    (ci && process.env.GITHUB_ACTIONS !== 'true')) {
  throw Error('Usage: node apps/web/scripts/verify-browser.mjs doctor|progress|vocabulary|cms|content-import|world-handoff|ci [--content-import] (ci only in Actions)');
}
const git = (...a) => execFileSync('git', ['-C', root, ...a], {encoding:'utf8'}).trim();
const identity = () => ({commit:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),clean:git('status','--porcelain') === ''});
const info = {schema:1, project:'LingoLife', environment:'chromium-fixture-api', mode, identity:identity(),
  buildProvenance:ci?'preceding CI web-build step':'caller-built; verify from clean disposable checkout',
  phases:{}, checks:[], limitations:['No real API or database exercised','No visual human review','Local build identity is not independently attested']};
const playwright = process.env.PROGRESS_PLAYWRIGHT_MODULE;
const chrome = process.env.PROGRESS_CHROME_PATH;
async function preflight(){
  if (!info.identity.clean) throw Error('Use a clean disposable checkout; tracked or untracked changes exist.');
  if (!playwright || !chrome) throw Error('Set PROGRESS_PLAYWRIGHT_MODULE and PROGRESS_CHROME_PATH to existing tools.');
  require.resolve(playwright);
  await access(chrome, constants.X_OK);
  await access(join(web,'dist/index.html'), constants.R_OK);
  await access(join(web,'vite.config.ts'), constants.R_OK);
}
if (mode === 'doctor') {
  try { await preflight(); info.phases.preflight='passed'; }
  catch(e) { info.phases.preflight='blocked'; info.error=e.message; process.exitCode=1; }
  console.log(JSON.stringify(info)); 
} else {
  // Local evidence stays outside the checkout; CI keeps the existing artifact layout.
  const evidence = ci ? resolve(process.env.RUNNER_TEMP || (()=>{throw Error('RUNNER_TEMP required')})()) :
    await mkdtemp(join(tmpdir(),'lingolife-verify-'));
  const progress = join(evidence,'progress-browser-artifacts');
  const vocabulary = join(evidence,'vocabulary-browser-artifacts');
  const cms = join(evidence,'cms-browser-artifacts');
  await mkdir(progress,{recursive:true});
  const receipt = join(progress,'verification.json');
  let server, base, phase='preflight';
  const jobs = {
    progress:['progress-browser.mjs',progress],
    vocabulary:['vocabulary-center-browser.mjs',vocabulary],
    cms:['cms-catalog-browser.mjs',cms],
    'content-import':['content-import-browser.mjs',progress],
    'world-handoff':['cms-world-handoff-browser.mjs',cms]
  };
  const selected = ci ? (process.env.LINGOLIFE_BROWSER_SELECTION?.split(',') ?? ['progress','vocabulary','cms',...(includeImport?['content-import']:[])]) : [mode];
  if(!selected.length||selected.some(name=>!Object.hasOwn(jobs,name))||new Set(selected).size!==selected.length)throw Error('Invalid browser selection');
  info.selected=selected;
  info.mobile=process.env.LINGOLIFE_BROWSER_MOBILE==='1';
  function run(file,output){
    return new Promise((ok,reject)=>{
      const child=spawn(process.execPath,[join(web,'scripts',file)],{cwd:root,stdio:'inherit',
        env:{...process.env,LINGOLIFE_PROGRESS_ONLY:'1',PROGRESS_WEB_URL:base,VOCABULARY_WEB_URL:base,
          PROGRESS_SCREENSHOT_DIR:output,VOCABULARY_SCREENSHOT_DIR:output,
          VOCABULARY_PLAYWRIGHT_MODULE:playwright,VOCABULARY_CHROME_PATH:chrome}});
      child.once('error',reject);
      child.once('close',(code,signal)=>code===0?ok():reject(Error(file+' failed: '+(signal??code))));
    });
  }
  async function pngs(dir){
    try {const entries=await readdir(dir,{recursive:true});
      const result=[];
      for(const name of entries.filter(n=>n.endsWith('.png'))){
        const s=await stat(join(dir,name));if(s.isFile()&&s.size>0)result.push(name);
      }
      return result.sort();
    }catch(e){if(e.code==='ENOENT')return [];throw e;}
  }
  try{
    await preflight();info.phases.preflight='passed';
    phase='launch';
    const {preview}=await import('vite');
    // Disable both inherited proxy tables; the middleware independently rejects
    // escaped fixture API/prototype requests before any Vite proxy or SPA fallback.
    server=await preview({root:web,configFile:join(web,'vite.config.ts'),
      preview:{host:'127.0.0.1',port:4173,strictPort:true,open:false},
      plugins:[{name:'fixture-only-no-backend',configResolved(config){
        config.preview.proxy=undefined;config.server.proxy=undefined;
      },configurePreviewServer(s){
        s.middlewares.use((req,res,next)=>{
          if (!['GET','HEAD'].includes(req.method) || /^\/(api|prototype)(\/|\?|$)/.test(req.url??'')) {
            res.statusCode=403;res.end('Fixture preview: backend disabled');return;
          }
          next();
        });
      }}]});
    const address=server.httpServer.address();
    if (!address || typeof address==='string' || address.address!=='127.0.0.1') throw Error('Unexpected preview bind address');
    base='http://127.0.0.1:'+address.port;
    info.phases.launch='passed';
    phase='doctor';
    const page=await fetch(base+'/progress',{signal:AbortSignal.timeout(5000)});
    if(!page.ok || !(page.headers.get('content-type')??'').includes('text/html')) throw Error('Preview is not serving the built app');
    const html=await page.text();
    const built=await readFile(join(web,'dist/index.html'),'utf8');
    if(html!==built)throw Error('Preview HTML differs from built index');
    for(const path of ['/api/banks','/prototype/lingolife_demo.html']){
      const response=await fetch(base+path,{signal:AbortSignal.timeout(5000)});
      if(response.status!==403 || await response.text()!=='Fixture preview: backend disabled')throw Error('Backend isolation check failed');
    }
    const write=await fetch(base+'/api/banks',{method:'POST',signal:AbortSignal.timeout(5000)});
    if(write.status!==403 || await write.text()!=='Fixture preview: backend disabled')throw Error('Write isolation check failed');
    info.phases.doctor='passed';
    phase='drive';
    for(const feature of selected){
      const [file,out]=jobs[feature];
      const check={feature,script:file,status:'running'};info.checks.push(check);
      try{await run(file,out);check.status='passed';}
      catch(e){check.status='failed';throw e;}
    }
    info.phases.drive='passed';
    phase='evidence';
    for(const check of info.checks){
      const [,out]=jobs[check.feature];
      const sub=check.feature==='cms'?join(out,'cms-catalog'):check.feature==='content-import'?join(out,'content-import'):out;
      check.screenshots=check.feature==='world-handoff'?[]:await pngs(sub);
      if(check.feature==='progress'){
        // Progress is a standalone journey. Nested import/CMS images are never its proof.
        if(check.screenshots.some(n=>n.startsWith('cms-catalog/')))throw Error('CMS screenshots duplicated in progress evidence');
        check.screenshots=check.screenshots.filter(n=>!n.includes('/'));
      }
      if(check.feature!=='world-handoff'&&!check.screenshots.length)throw Error('Missing screenshot evidence: '+check.feature);
      if(check.feature==='cms'&&(!check.screenshots.some(n=>n.endsWith('desktop.png'))||(info.mobile&&!check.screenshots.some(n=>n.endsWith('mobile.png')))))throw Error('Missing CMS evidence for selected viewport');
    }
    const end=identity();
    if(!end.clean||end.tree!==info.identity.tree||end.commit!==info.identity.commit)throw Error('Checkout changed during verification');
    info.phases.evidence='passed';
  }catch(e){info.phases[phase]='failed';info.error=e.message;process.exitCode=1;}
  finally{
    try{
      if(server){
        // Own the in-process preview only, never kill a process by name/port.
        await server.close();
        if(server.httpServer.listening)throw Error('Owned preview still listening');
      }
      info.phases.cleanup=server?'passed':'not-started';
    }catch(e){info.phases.cleanup='failed';info.cleanupError=e.message;process.exitCode=1;}
    await writeFile(receipt,JSON.stringify(info,null,2)+'\n',{flag:'wx'});
    const saved=JSON.parse(await readFile(receipt,'utf8'));
    if(saved.identity.tree!==info.identity.tree)throw Error('Evidence was not retained');
    console.log(JSON.stringify(info));
    console.log('Verification evidence: '+receipt);
  }
}
