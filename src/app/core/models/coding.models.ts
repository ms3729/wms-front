/**
 * Domain models for the 5-level product coding tree.
 * `code` is the unique identifier at each level.
 */

export interface Segment {
  code: string;
  name: string;
}

export interface Group {
  code: string;
  name: string;
  segmentCode: string;
}

export interface Commodity {
  code: string;
  name: string;
  groupCode: string;
}

export interface Attribute {
  code: string;
  name: string;
  commodityCode: string;
  minAmount: number;
  maxAmount: number;
  initialAmount: number;
  measurementUnitCode: string;
}

export interface Sequence {
  code: string;
  name: string;
  attributeCode: string;
  minAmount: number;
  maxAmount: number;
  initialAmount: number;
  measurementUnitCode: string;
}

export interface MeasurementUnit {
  code: string;
  name: string;
}

export type CodingLevel = 'segment' | 'group' | 'commodity' | 'attribute' | 'sequence';

export type CodingItem = Segment | Group | Commodity | Attribute | Sequence;

export const LEVEL_LABELS: Record<CodingLevel, string> = {
  segment: 'گروه اصلی',
  group: 'گروه',
  commodity: 'کالا',
  attribute: 'مشخصات فنی',
  sequence: 'شماره توالی',
};

export const CHILD_LEVEL: Record<CodingLevel, CodingLevel | null> = {
  segment: 'group',
  group: 'commodity',
  commodity: 'attribute',
  attribute: 'sequence',
  sequence: null,
};

export const PARENT_LEVEL: Record<CodingLevel, CodingLevel | null> = {
  segment: null,
  group: 'segment',
  commodity: 'group',
  attribute: 'commodity',
  sequence: 'attribute',
};

export interface CodingSearchHit {
  item: CodingItem;
  level: CodingLevel;
  parentCode: string | null;
}

export interface CodingPathStep {
  level: CodingLevel;
  code: string;
}

export const CHILD_LABELS: Record<CodingLevel, string | null> = {
  segment: 'گروه',
  group: 'کالا',
  commodity: 'مشخصات فنی',
  attribute: 'شماره توالی',
  sequence: null,
};

export function hasAmountFields(level: CodingLevel): boolean {
  return level === 'attribute' || level === 'sequence';
}

/** View-model used by the lazy tree. Domain data stays in `data`. */
export interface TreeNodeView {
  level: CodingLevel;
  code: string;
  name: string;
  parentCode: string | null;
  data: CodingItem;
  children: TreeNodeView[];
  childrenLoaded: boolean;
  expanded: boolean;
  loading: boolean;
}

export interface ItemFormValue {
  name: string;
  code: string;
  minAmount?: number | null;
  maxAmount?: number | null;
  initialAmount?: number | null;
  measurementUnitCode?: string | null;
}
