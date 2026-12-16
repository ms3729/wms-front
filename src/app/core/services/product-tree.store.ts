import {
  Attribute,
  CodingItem,
  CodingLevel,
  CodingPathStep,
  CodingSearchHit,
  Commodity,
  Group,
  ItemFormValue,
  PARENT_LEVEL,
  Segment,
  Sequence,
} from '../models/coding.models';
import {
  SEED_ATTRIBUTES,
  SEED_COMMODITIES,
  SEED_GROUPS,
  SEED_SEGMENTS,
  SEED_SEQUENCES,
} from './product-tree.seed';

export class ProductTreeStore {
  segments: Segment[] = [...SEED_SEGMENTS];
  groups: Group[] = [...SEED_GROUPS];
  commodities: Commodity[] = [...SEED_COMMODITIES];
  attributes: Attribute[] = [...SEED_ATTRIBUTES];
  sequences: Sequence[] = [...SEED_SEQUENCES];

  usedUnitCodes(): string[] {
    return [
      ...this.attributes.map((a) => a.measurementUnitCode),
      ...this.sequences.map((s) => s.measurementUnitCode),
    ];
  }

  list(level: CodingLevel, parentCode: string | null = null): CodingItem[] {
    switch (level) {
      case 'segment':
        return this.segments;
      case 'group':
        return this.groups.filter((g) => g.segmentCode === parentCode);
      case 'commodity':
        return this.commodities.filter((c) => c.groupCode === parentCode);
      case 'attribute':
        return this.attributes.filter((a) => a.commodityCode === parentCode);
      case 'sequence':
        return this.sequences.filter((s) => s.attributeCode === parentCode);
    }
  }

  find(level: CodingLevel, code: string): CodingItem | undefined {
    return this.all(level).find((item) => item.code === code);
  }

  search(query: string): CodingSearchHit[] {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const levels: CodingLevel[] = ['segment', 'group', 'commodity', 'attribute', 'sequence'];
    const hits: CodingSearchHit[] = [];
    for (const level of levels) {
      for (const item of this.all(level)) {
        if (item.code.toLowerCase().includes(q) || item.name.toLowerCase().includes(q)) {
          hits.push({ item, level, parentCode: this.parentOf(level, item) });
        }
      }
    }
    return hits;
  }

  pathTo(level: CodingLevel, code: string): CodingPathStep[] {
    const path: CodingPathStep[] = [];
    let currentLevel: CodingLevel | null = level;
    let currentCode: string | null = code;
    while (currentLevel && currentCode) {
      const item = this.find(currentLevel, currentCode);
      if (!item) break;
      path.unshift({ level: currentLevel, code: currentCode });
      currentCode = this.parentOf(currentLevel, item);
      currentLevel = PARENT_LEVEL[currentLevel];
    }
    return path;
  }

  parentOf(level: CodingLevel, item: CodingItem): string | null {
    if (level === 'segment') return null;
    if (level === 'group') return (item as Group).segmentCode;
    if (level === 'commodity') return (item as Commodity).groupCode;
    if (level === 'attribute') return (item as Attribute).commodityCode;
    return (item as Sequence).attributeCode;
  }

  generateCode(level: CodingLevel, parentCode: string | null = null): string {
    const max = this.list(level, parentCode).reduce((acc, item) => {
      const suffix = parentCode ? item.code.slice(parentCode.length) : item.code;
      const num = Number.parseInt(suffix, 10);
      return Number.isFinite(num) ? Math.max(acc, num) : acc;
    }, 0);
    const width = level === 'attribute' || level === 'sequence' ? 3 : 2;
    const next = String(max + 1).padStart(width, '0');
    return parentCode ? `${parentCode}${next}` : next;
  }

  build(level: CodingLevel, parentCode: string | null, value: ItemFormValue): CodingItem {
    const name = value.name.trim();
    const code = value.code.trim();
    if (!name || !code) throw new Error('نام و کد الزامی است.');
    if (level === 'segment') return { code, name };
    if (!parentCode) throw new Error('نود والد مشخص نیست.');
    if (level === 'group') return { code, name, segmentCode: parentCode };
    if (level === 'commodity') return { code, name, groupCode: parentCode };

    const minAmount = Number(value.minAmount);
    const maxAmount = Number(value.maxAmount);
    const initialAmount = Number(value.initialAmount);
    const measurementUnitCode = (value.measurementUnitCode ?? '').trim();
    if (!measurementUnitCode) throw new Error('واحد شمارش الزامی است.');
    if (![minAmount, maxAmount, initialAmount].every(Number.isFinite)) {
      throw new Error('مقادیر عددی نامعتبر است.');
    }
    if (minAmount > maxAmount) throw new Error('حداقل مقدار نمی‌تواند از حداکثر بیشتر باشد.');
    if (initialAmount < minAmount || initialAmount > maxAmount) {
      throw new Error('مقدار اولیه باید بین حداقل و حداکثر باشد.');
    }
    const amounts = { minAmount, maxAmount, initialAmount, measurementUnitCode };
    if (level === 'attribute') return { code, name, commodityCode: parentCode, ...amounts };
    return { code, name, attributeCode: parentCode, ...amounts };
  }

  insert(level: CodingLevel, item: CodingItem): void {
    this.assign(level, [...this.all(level), item]);
  }

  replace(level: CodingLevel, code: string, next: CodingItem): void {
    this.assign(
      level,
      this.all(level).map((item) => (item.code === code ? next : item)),
    );
  }

  removeCascade(level: CodingLevel, code: string): void {
    if (level === 'segment') {
      this.groups.filter((g) => g.segmentCode === code).forEach((g) => this.removeCascade('group', g.code));
    } else if (level === 'group') {
      this.commodities.filter((c) => c.groupCode === code).forEach((c) => this.removeCascade('commodity', c.code));
    } else if (level === 'commodity') {
      this.attributes.filter((a) => a.commodityCode === code).forEach((a) => this.removeCascade('attribute', a.code));
    } else if (level === 'attribute') {
      this.sequences = this.sequences.filter((s) => s.attributeCode !== code);
    }
    this.assign(
      level,
      this.all(level).filter((item) => item.code !== code),
    );
  }

  private all(level: CodingLevel): CodingItem[] {
    switch (level) {
      case 'segment':
        return this.segments;
      case 'group':
        return this.groups;
      case 'commodity':
        return this.commodities;
      case 'attribute':
        return this.attributes;
      case 'sequence':
        return this.sequences;
    }
  }

  private assign(level: CodingLevel, items: CodingItem[]): void {
    if (level === 'segment') this.segments = items as Segment[];
    if (level === 'group') this.groups = items as Group[];
    if (level === 'commodity') this.commodities = items as Commodity[];
    if (level === 'attribute') this.attributes = items as Attribute[];
    if (level === 'sequence') this.sequences = items as Sequence[];
  }
}
