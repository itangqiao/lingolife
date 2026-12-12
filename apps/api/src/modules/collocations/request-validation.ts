import { BadRequestException, HttpException, HttpStatus } from '@nestjs/common';
import { productionCategories, type ProductionCategory } from '../../collocation-production-history';

export function assertCollocationScope(bankId?: string, senseId?: string) {
  if (bankId !== undefined && (typeof bankId !== 'string' || !bankId || bankId.length > 100)) {
    throw new BadRequestException('无效词库');
  }
  if (senseId !== undefined && (typeof senseId !== 'string' || !senseId || senseId.length > 100)) {
    throw new BadRequestException('无效义项');
  }
}

export function productionHistoryQuery(rawPage?: string, category?: string, pending?: string) {
  const page = rawPage === undefined ? 1 : Number(rawPage);
  if (rawPage !== undefined && (typeof rawPage !== 'string' || !Number.isInteger(page) || page < 1 || page > 100000)) {
    throw new BadRequestException('无效页码');
  }
  if (category !== undefined && !productionCategories.includes(category as ProductionCategory)) {
    throw new BadRequestException('无效问题类别');
  }
  if (pending !== undefined && pending !== 'true' && pending !== 'false') {
    throw new BadRequestException('无效改写筛选');
  }
  return { page, filter: { category: category as ProductionCategory | undefined, pending: pending === 'true' } };
}

export function assertFeedbackRequest(origin?: string, contentType?: string) {
  if (origin && !/^http:\/\/(127\.0\.0\.1|localhost):5173$/.test(origin)) {
    throw new HttpException('不允许此来源访问模型服务', HttpStatus.FORBIDDEN);
  }
  if (!contentType?.toLowerCase().startsWith('application/json')) {
    throw new BadRequestException('请使用 JSON 请求');
  }
}
