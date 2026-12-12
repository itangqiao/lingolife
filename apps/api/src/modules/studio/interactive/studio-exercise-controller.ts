import {Body,Controller,Get,Param,Post} from '@nestjs/common';
import {Database} from '../../../infrastructure/database';
import {publishedExercise,publicExercise,gradeExercise,saveExerciseAttempt,exerciseAttemptHistory} from './studio-exercise';
@Controller('studio-exercises')
export class StudioExerciseController{
 constructor(private readonly db:Database){}
 @Get() async catalog(){
  const rows=await this.db.studioExerciseRevision.findMany({where:{publishedAt:{not:null}},orderBy:[{publishedAt:'desc'},{version:'desc'}],distinct:['assetId'],take:100,select:{id:true,title:true,level:true,version:true,publishedAt:true}});
  return rows;
 }
 @Get(':id') async detail(@Param('id') id:string){
  const {row,candidate}=await publishedExercise(this.db,id);
  return {id:row.id,version:row.version,...publicExercise(candidate)};
 }
 @Get(':id/attempts') async attempts(@Param('id') id:string){return exerciseAttemptHistory(this.db,id)}
 @Post(':id/attempts') async saveAttempt(@Param('id') id:string,@Body() raw:unknown){return saveExerciseAttempt(this.db,id,raw)}
 @Post(':id/grade') async grade(@Param('id') id:string,@Body() raw:unknown){
  const {candidate}=await publishedExercise(this.db,id);
  return gradeExercise(candidate,raw&&typeof raw==='object'?(raw as {answers?:unknown}).answers:undefined);
 }
}
