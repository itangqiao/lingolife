import {PrismaClient} from '@prisma/client';
import {backfillInteractiveAssetBaselines} from './studio-interactive-revisions';

async function main(){
 if(process.env.STUDIO_INTERACTIVE_BASELINE!=='1')throw Error('Set STUDIO_INTERACTIVE_BASELINE=1 to explicitly snapshot existing interactive content.');
 const db=new PrismaClient();
 try{process.stdout.write(JSON.stringify(await backfillInteractiveAssetBaselines(db),null,2)+'\\n')}
 finally{await db.$disconnect()}
}
void main().catch(error=>{process.stderr.write((error instanceof Error?error.stack:String(error))+'\\n');process.exitCode=1});
