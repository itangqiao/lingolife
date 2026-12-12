import {
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Database } from '../../infrastructure/database';
import {
  BreadthDecisionDto,
  BreadthFillDto,
  ExpansionConfirmDto,
  ExpansionDeferDto,
  GapBatchDto,
} from './breadth.dto';
import { expansionQueue, expansionKind, confirmExpansion, deferExpansion } from './breadth-expansion';
import { readBreadthGaps } from './breadth-gaps';
import { readBreadthPool } from './breadth-pool';
import { readBreadthFill, applyBreadthFill } from './breadth-fill';
import { readDailyBreadthSchedule } from './breadth-schedule';
import { saveGapBatch } from './breadth-gap-batch';
import { readBreadthStatus, recordBreadthDecision } from './breadth-learning';

@Controller()
export class BreadthController {
  constructor(private readonly db: Database) {}

  @Post('vocabulary/breadth/expansion/:kind/:id/later') async expansionLater(
    @Param('kind') kind: string,
    @Param('id') id: string,
    @Body() dto: ExpansionDeferDto,
  ) {
    return deferExpansion(this.db, expansionKind(kind), id, dto);
  }

  @Get('vocabulary/breadth/schedule') async breadthSchedule() {
    return readDailyBreadthSchedule(this.db);
  }

  @Get('vocabulary/breadth/fill') async breadthFill(
    @Query('page') page?: string,
    @Query('snapshotId') snapshotId?: string,
    @Query('band') band?: string,
  ) {
    return readBreadthFill(this.db, page, new Date(), { snapshotId, band });
  }

  @Post('vocabulary/breadth/fill') async saveBreadthFill(@Body() dto: BreadthFillDto) {
    return applyBreadthFill(this.db, dto.items);
  }

  @Get('vocabulary/breadth/pool') async breadthPool(
    @Query('filter') filter: unknown,
    @Query('page') page: unknown,
  ) {
    return readBreadthPool(this.db, { filter, page });
  }

  @Get('vocabulary/breadth/gaps') async breadthGaps(
    @Query('snapshotId') snapshotId: unknown,
    @Query('band') band: unknown,
    @Query('page') page: unknown,
    @Query('filter') filter: unknown,
    @Query('minimum') minimum: unknown,
    @Query('sort') sort: unknown,
  ) {
    return readBreadthGaps(this.db, { snapshotId, band, page, filter, minimum, sort });
  }

  @Post('vocabulary/breadth/gaps/batch') async saveBreadthGapBatch(@Body() dto: GapBatchDto) {
    return saveGapBatch(this.db, dto.items);
  }

  @Get('vocabulary/breadth/expansion') async breadthExpansion(
    @Query('kind') kind: unknown,
    @Query('snapshotId') snapshotId: unknown,
    @Query('band') band: unknown,
    @Query('category') category: unknown,
    @Query('multiOnly') multiOnly: unknown,
    @Query('knownOnly') knownOnly: unknown,
    @Query('ids') ids: unknown,
    @Query('scheduled') scheduled: unknown,
  ) {
    return expansionQueue(this.db, {
      kind,
      snapshotId,
      band,
      category,
      multiOnly,
      knownOnly,
      ids,
      scheduled,
    });
  }

  @Patch('vocabulary/breadth/expansion/:kind/:id') async expansionConfirm(
    @Param('kind') kind: string,
    @Param('id') id: string,
    @Body() dto: ExpansionConfirmDto,
  ) {
    return confirmExpansion(this.db, expansionKind(kind), id, dto);
  }

  @Get('vocabulary/breadth/status') async breadthStatus() {
    return readBreadthStatus(this.db);
  }

  @Post('words/:id/breadth-decision') async breadthDecision(
    @Param('id') id: string,
    @Body() dto: BreadthDecisionDto,
  ) {
    return recordBreadthDecision(this.db, id, dto);
  }

  @Patch('words/:id/breadth-confirm') async breadthConfirm(@Param('id') id: string) {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Word" WHERE id = ${id} FOR UPDATE`;
      const word = await tx.word.findUnique({ where: { id }, select: { mastery: true, meaning: true } });
      if (!word) throw new NotFoundException('词汇不存在');
      if (!word.meaning.trim()) throw new ConflictException('词汇释义已变化，请重新读取');
      await tx.wordBreadthState.deleteMany({ where: { wordId: id } });
      if (word.mastery !== 'NEW') return { mastery: word.mastery };
      return tx.word.update({ where: { id }, data: { mastery: 'PASSIVE' }, select: { mastery: true } });
    });
  }
}
