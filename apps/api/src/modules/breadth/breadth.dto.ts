import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import type { BreadthAction } from './breadth-learning';

class BreadthFillItemDto {
  @IsString() @MaxLength(100) wordId!: string;
  @IsString() @MaxLength(200) expectedText!: string;
  @IsIn(['dictionary', 'manual']) mode!: 'dictionary' | 'manual';
  @IsOptional() @IsString() @MaxLength(128) snapshotId?: string;
  @IsOptional() @IsString() @MaxLength(64) token?: string;
  @IsOptional() @IsString() @MaxLength(2000) meaning?: string;
  @IsOptional() @IsString() @MaxLength(100) part?: string;
  @IsOptional() @IsString() @MaxLength(200) phonetic?: string;
}
export class BreadthFillDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => BreadthFillItemDto)
  items!: BreadthFillItemDto[];
}

class GapDraftDto {
  @IsIn(['sense', 'collocation']) kind!: 'sense' | 'collocation';
  @IsString() @MaxLength(200) wordId!: string;
  @IsString() @MaxLength(200) expectedText!: string;
  @IsString() @MaxLength(128) snapshotId!: string;
  @IsString() @MaxLength(2000) meaning!: string;
  @IsOptional() @IsString() @MaxLength(100) part?: string;
  @IsOptional() @IsString() @MaxLength(4000) example?: string;
  @IsOptional() @IsString() @MaxLength(2200) sourceLine?: string;
  @IsOptional() @IsString() @MaxLength(32) pos?: string;
  @IsOptional() @IsString() @MaxLength(32) relation?: string;
  @IsOptional() @IsString() @MaxLength(200) partner?: string;
  @IsOptional() @IsString() @MaxLength(200) senseId?: string;
  @IsOptional() @IsString() @MaxLength(200) senseFingerprint?: string;
  @IsOptional() @IsString() @MaxLength(200) phrase?: string;
}
export class GapBatchDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => GapDraftDto)
  items!: GapDraftDto[];
}
export class ExpansionConfirmDto {
  @IsString() @MaxLength(200) senseId!: string;
  @IsString() @MaxLength(200) senseFingerprint!: string;
  @IsOptional() @IsString() @MaxLength(200) fingerprint?: string;
  @IsOptional() @IsInt() @Min(0) version?: number;
}
export class ExpansionDeferDto extends ExpansionConfirmDto {
  @IsUUID() requestId!: string;
}
export class BreadthDecisionDto {
  @IsUUID() id!: string;
  @IsIn(['known', 'later']) action!: BreadthAction;
}
