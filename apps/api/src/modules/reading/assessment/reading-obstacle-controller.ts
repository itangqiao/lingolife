import {BadRequestException,Body,Controller,Post} from '@nestjs/common';
import {ArrayMaxSize,ArrayMinSize,IsArray,IsString,MaxLength,ValidateNested} from 'class-validator';
import {Type} from 'class-transformer';
import {Database} from '../../../infrastructure/database';
import {analyzeReadingSentences,validSentenceBatch,MAX_SENTENCES} from '../reading-obstacles';
class ItemDto{
 @IsString() @MaxLength(50) id!:string;
 @IsString() @MaxLength(2000) text!:string;
}
class BatchDto{
 @IsArray() @ArrayMinSize(1) @ArrayMaxSize(MAX_SENTENCES) @ValidateNested({each:true}) @Type(()=>ItemDto) items!:ItemDto[];
}
@Controller('reading-obstacles')
export class ReadingObstacleController{
 constructor(private readonly db:Database){}
 @Post('analyze') async analyze(@Body() dto:BatchDto){
  if(!validSentenceBatch(dto.items))throw new BadRequestException('候选句无效或超出单次24000字符限制');
  return {items:await analyzeReadingSentences(this.db,dto.items)};
 }
}
