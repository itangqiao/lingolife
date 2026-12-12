// Real encoded media, real isolated Garage, real Chromium. No user data or live API.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {createRequire}=require('node:module');
const {mkdtemp,mkdir,writeFile,copyFile,rm,stat}=require('node:fs/promises');
const {tmpdir}=require('node:os');
const {join,resolve}=require('node:path');
const {randomUUID}=require('node:crypto');
const {once}=require('node:events');
const express=require('express');
const {S3Client,CreateBucketCommand}=require('@aws-sdk/client-s3');
const {createGeneratedS3,parseS3Settings}=require('../../apps/api/src/modules/studio/media/studio-generated-s3');
const {migrateMedia}=require('../../apps/api/src/modules/studio/media/studio-media-recovery');
const {storyMediaMiddleware}=require('../../apps/api/src/modules/studio/media/studio-generated-media-http');

async function main(){
 const cfg=parseS3Settings(process.env);
 assert.ok(cfg&&process.env.LINGO_S3_INTEGRATION==='1'&&process.env.GITHUB_ACTIONS==='true','isolated Actions environment required');
 assert.equal(new URL(cfg.endpoint).hostname,'127.0.0.1','loopback Garage required');
 assert.ok(process.env.PROGRESS_PLAYWRIGHT_MODULE&&process.env.PROGRESS_CHROME_PATH&&process.env.GARAGE_BROWSER_EVIDENCE);
 const {chromium}=createRequire(__filename)(process.env.PROGRESS_PLAYWRIGHT_MODULE);
 const evidence=resolve(process.env.GARAGE_BROWSER_EVIDENCE);
 await mkdir(evidence,{recursive:true});
 const tmp=await mkdtemp(join(tmpdir(),'lingolife-codec-fixture-'));
 const source=join(tmp,'source'),fallback=join(tmp,'fallback'),dir=join(source,'A2');
 const bucket='codec-test-'+randomUUID();
 const admin=new S3Client({endpoint:cfg.endpoint,region:cfg.region,forcePathStyle:true,credentials:{accessKeyId:cfg.accessKeyId,secretAccessKey:cfg.secretAccessKey},requestChecksumCalculation:'WHEN_REQUIRED'});
 const store=createGeneratedS3({...cfg,bucket});
 const report={schema:1,environment:'real-garage-and-chromium-encoded-fixtures',commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),checks:[],requests:[],limitations:['Synthetic media, production HTTP middleware, isolated fixture page; no personal media, full learning UI or physical audio output exercised.']};
 let browser,server;
 function ffmpeg(args,file){
  execFileSync('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-threads','1','-filter_threads','1',...args,join(dir,file)],{timeout:60000,stdio:['ignore','ignore','pipe']});
 }
 try{
  await mkdir(dir,{recursive:true});await mkdir(join(fallback,'A2'),{recursive:true});
  ffmpeg(['-f','lavfi','-i','sine=frequency=440:sample_rate=44100','-t','8','-c:a','pcm_s16le'],'voice.wav');
  ffmpeg(['-f','lavfi','-i','sine=frequency=660:sample_rate=44100','-t','8','-c:a','libmp3lame','-b:a','96k'],'voice.mp3');
  const video=['-f','lavfi','-i','testsrc2=size=320x180:rate=24','-t','8','-an','-g','24'];
  ffmpeg([...video,'-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p','-movflags','+faststart'],'scene.mp4');
  ffmpeg([...video,'-c:v','libvpx','-b:v','320k','-deadline','realtime'],'scene.webm');
  await writeFile(join(dir,'caption.vtt'),'WEBVTT\n\n00:00:04.000 --> 00:00:07.000\nLingoLife subtitle proof\n');
  await writeFile(join(dir,'caption.srt'),'1\n00:00:04,000 --> 00:00:07,000\nLingoLife subtitle proof\n');
  await copyFile(join(dir,'voice.wav'),join(fallback,'A2','legacy.wav'));
  await admin.send(new CreateBucketCommand({Bucket:bucket}));
  const copied=await migrateMedia(source,store,true);assert.equal(copied.copied,6);
  assert.equal(await store.head('A2/legacy.wav'),null);
  for(const row of copied.manifest.entries)assert.equal((await stat(join(source,row.path.slice('/media/story/'.length)))).size,row.bytes);
  report.checks.push({name:'encoded fixtures migrated; source retained',passed:true,files:copied.manifest.entries});
  const app=express();
  app.use('/media/story',storyMediaMiddleware(fallback,store));
  app.get('/fixture',(req,res)=>{
   const format=req.query.video==='webm'?'webm':'mp4';
   const audio=req.query.audio==='legacy'?'legacy.wav':req.query.audio==='wav'?'voice.wav':'voice.mp3';
   res.type('html').send('<!doctype html><html lang="en"><meta charset="utf-8"><title>Media delivery test</title><style>body{font:18px system-ui;background:white;color:#202124;margin:40px}main{max-width:900px;margin:auto}video{display:block;width:640px;background:#222}input{width:640px;display:block;margin:20px 0}button{padding:8px 16px;margin:10px}</style><main><h1>LingoLife media delivery</h1><audio id="audio" controls preload="metadata" src="/media/story/A2/'+audio+'"></audio><button id="audio-play">Play audio</button><video id="video" controls preload="metadata" playsinline src="/media/story/A2/scene.'+format+'"><track id="track" kind="subtitles" srclang="en" label="English" src="/media/story/A2/caption.vtt" default></video><button id="video-play">Play video</button><label for="seek">Video seek position</label><input id="seek" type="range" min="0" max="8" step="0.1" value="0"><output id="position">0</output></main><script>const a=document.querySelector("#audio"),v=document.querySelector("#video"),s=document.querySelector("#seek");window.seekEvents=0;v.addEventListener("seeked",()=>{window.seekEvents++;document.querySelector("#position").textContent=v.currentTime.toFixed(2)});document.querySelector("#audio-play").onclick=()=>a.play();document.querySelector("#video-play").onclick=()=>v.play();s.oninput=()=>{v.currentTime=Number(s.value)};</script></html>');
  });
  server=app.listen(0,'127.0.0.1');await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:process.env.PROGRESS_CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  report.browser=browser.version();
  const page=await browser.newPage({viewport:{width:1440,height:960},colorScheme:'light'});
  page.on('response',r=>{
   const u=new URL(r.url());
   if(u.origin===base&&u.pathname.startsWith('/media/story/')){
    report.requests.push({path:u.pathname,status:r.status(),range:r.request().headers()['range']??null,contentRange:r.headers()['content-range']??null});
   }
  });
  for(const audio of ['mp3','wav','legacy']){
   await page.goto(base+'/fixture?audio='+audio);
   await page.waitForFunction(()=>{const a=document.querySelector('#audio');return a.readyState>=2&&a.duration>7});
   await page.locator('#audio-play').click();
   await page.waitForFunction(()=>{const a=document.querySelector('#audio');return !a.paused&&a.currentTime>0.3&&!a.error});
   const state=await page.evaluate(()=>{const a=document.querySelector('#audio');const result={time:a.currentTime,duration:a.duration,readyState:a.readyState};a.pause();return result});
   report.checks.push({name:'audio '+audio,passed:true,...state});
   if(audio==='mp3')await page.screenshot({path:join(evidence,'audio-playback.png')});
  }
  for(const format of ['mp4','webm']){
   await page.goto(base+'/fixture?video='+format);
   await page.waitForFunction(()=>{const v=document.querySelector('#video');return v.readyState>=2&&v.duration>7&&v.videoWidth===320});
   await page.locator('#video-play').click();
   await page.waitForFunction(()=>{const v=document.querySelector('#video');return !v.paused&&v.currentTime>0.3&&v.getVideoPlaybackQuality().totalVideoFrames>0&&!v.error});
   await page.evaluate(()=>{document.querySelector('#video').pause()});
   const slider=await page.locator('#seek').boundingBox();assert.ok(slider);
   await page.mouse.move(slider.x+8,slider.y+slider.height/2);await page.mouse.down();
   await page.mouse.move(slider.x+slider.width*0.65,slider.y+slider.height/2,{steps:8});await page.mouse.up();
   await page.waitForFunction(()=>{const v=document.querySelector('#video'),track=v.textTracks[0];return window.seekEvents>0&&!v.seeking&&v.currentTime>4.5&&v.currentTime<6.5&&track.activeCues&&Array.from(track.activeCues).some(c=>c.text==='LingoLife subtitle proof')});
   const seek=await page.evaluate(()=>{const v=document.querySelector('#video');return {time:v.currentTime,frames:v.getVideoPlaybackQuality().totalVideoFrames,seekEvents:window.seekEvents,cue:v.textTracks[0].activeCues[0].text}});
   await page.screenshot({path:join(evidence,format+'-seek-subtitle.png')});
   await page.locator('#video-play').click();
   await page.waitForFunction(start=>{const v=document.querySelector('#video');return !v.paused&&v.currentTime>start+0.25&&!v.error},seek.time);
   await page.evaluate(()=>document.querySelector('#video').pause());
   assert.ok(report.requests.some(r=>r.path==='/media/story/A2/scene.'+format&&r.status===206&&r.range&&r.contentRange),'missing real browser Range response for '+format);
   report.checks.push({name:format+' decoded playback, drag/seek, VTT cue and resumed playback',passed:true,...seek});
  }
  const subtitle=await page.evaluate(async()=>{const r=await fetch('/media/story/A2/caption.srt');return {status:r.status,text:await r.text()}});
  assert.equal(subtitle.status,200);assert.ok(subtitle.text.includes('LingoLife subtitle proof'));
  report.checks.push({name:'SRT historical URL retrieval (native track uses VTT)',passed:true});
  assert.ok(report.requests.some(r=>r.path==='/media/story/A2/legacy.wav'&&[200,206].includes(r.status)));
  report.checks.push({name:'historical local fallback decoded by Chromium',passed:true});
  report.status='passed';
  console.log('PASS: real Chromium MP3/WAV, MP4/WebM decoded playback, drag seek, VTT cues, SRT URL and local fallback');
 }catch(e){report.status='failed';report.error=e.message;throw e}
 finally{
  if(browser)await browser.close();
  if(server){server.closeAllConnections?.();await new Promise(ok=>server.close(ok))}
  store.close();admin.destroy();
  await writeFile(join(evidence,'verification.json'),JSON.stringify(report,null,2)+'\n');
  await rm(tmp,{recursive:true,force:true});
 }
}
main().catch(e=>{console.error(e);process.exitCode=1});
