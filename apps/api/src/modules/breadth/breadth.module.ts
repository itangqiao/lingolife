import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database.module';
import { BreadthController } from './breadth.controller';

@Module({
  imports: [DatabaseModule],
  controllers: [BreadthController],
})
export class BreadthModule {}
