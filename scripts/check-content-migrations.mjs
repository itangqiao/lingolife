import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
// Target direct curriculum/content inserts. Historical migrations are intentionally excluded.
// This is a policy guard, not a general SQL parser.
const tables='StorySeason|StoryVolume|StoryChapter|StoryRevision|StoryRevisionTarget|StoryAsset|ReadingDocument|StudioReadingPublication|StudioExerciseRevision';
const pattern=new RegExp('\\b(?:INSERT\\s+INTO|COPY)\\s+(?:(?:"[^"]+"|[\\w]+)\\s*\\.\\s*)?"?(?:'+tables+')"?(?=\\s|\\(|;|$)','i');
const [base,head]=process.argv.slice(2);
if(!base||!head)throw Error('Usage: node scripts/check-content-migrations.mjs <base> <head>');
const files=execFileSync('git',['diff','--name-only','--diff-filter=A','-z',base,head,'--','packages/db/prisma/migrations/'],{encoding:'utf8'}).split('\0').filter(p=>p.endsWith('/migration.sql'));
const offenders=files.filter(path=>pattern.test(readFileSync(path,'utf8')));
if(offenders.length){
 console.error('Ordinary curriculum content belongs in the content importer, not new SQL migrations:\n'+offenders.join('\n'));
 process.exitCode=1;
}else console.log('Content migration guard passed ('+files.length+' new migrations).');
