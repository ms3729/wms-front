import { Injectable, inject } from '@angular/core';
import { Observable, delay, of, throwError } from 'rxjs';
import {
  Attribute,
  CodingItem,
  CodingLevel,
  CodingPathStep,
  CodingSearchHit,
  Commodity,
  Group,
  ItemFormValue,
  Segment,
  Sequence,
} from '../models/coding.models';
import { MeasurementUnitMockService } from './measurement-unit.mock.service';
import { ProductTreeStore } from './product-tree.store';

const LATENCY_MS = 420;

@Injectable({ providedIn: 'root' })
export class ProductTreeMockService {
  private readonly units = inject(MeasurementUnitMockService);
  private readonly store = new ProductTreeStore();

  constructor() {
    this.syncUnitUsage();
  }

  getSegments(): Observable<Segment[]> {
    return this.wrap(this.store.segments.map((s) => ({ ...s })));
  }

  getGroups(segmentCode: string): Observable<Group[]> {
    return this.wrap(this.store.list('group', segmentCode).map((g) => ({ ...(g as Group) })));
  }

  getCommodities(groupCode: string): Observable<Commodity[]> {
    return this.wrap(this.store.list('commodity', groupCode).map((c) => ({ ...(c as Commodity) })));
  }

  getAttributes(commodityCode: string): Observable<Attribute[]> {
    return this.wrap(this.store.list('attribute', commodityCode).map((a) => ({ ...(a as Attribute) })));
  }

  getSequences(attributeCode: string): Observable<Sequence[]> {
    return this.wrap(this.store.list('sequence', attributeCode).map((s) => ({ ...(s as Sequence) })));
  }

  getChildren(level: CodingLevel, parentCode: string): Observable<CodingItem[]> {
    if (level === 'group') return this.getGroups(parentCode);
    if (level === 'commodity') return this.getCommodities(parentCode);
    if (level === 'attribute') return this.getAttributes(parentCode);
    if (level === 'sequence') return this.getSequences(parentCode);
    return this.getSegments();
  }

  generateCode(level: CodingLevel, parentCode: string | null = null): string {
    return this.store.generateCode(level, parentCode);
  }

  search(query: string): Observable<CodingSearchHit[]> {
    return of(this.store.search(query));
  }

  pathTo(level: CodingLevel, code: string): Observable<CodingPathStep[]> {
    return of(this.store.pathTo(level, code));
  }

  create(level: CodingLevel, parentCode: string | null, value: ItemFormValue): Observable<CodingItem> {
    try {
      const item = this.store.build(level, parentCode, value);
      if (this.store.find(level, item.code)) {
        throw new Error('این کد در همین سطح قبلاً ثبت شده است.');
      }
      this.store.insert(level, item);
      this.syncUnitUsage();
      return this.wrap({ ...item });
    } catch (err) {
      return throwError(() => err);
    }
  }

  update(level: CodingLevel, code: string, value: ItemFormValue): Observable<CodingItem> {
    try {
      const current = this.store.find(level, code);
      if (!current) throw new Error('آیتم یافت نشد.');
      const next = this.store.build(level, this.store.parentOf(level, current), { ...value, code });
      this.store.replace(level, code, next);
      this.syncUnitUsage();
      return this.wrap({ ...next });
    } catch (err) {
      return throwError(() => err);
    }
  }

  delete(level: CodingLevel, code: string): Observable<void> {
    if (!this.store.find(level, code)) {
      return throwError(() => new Error('آیتم یافت نشد.'));
    }
    this.store.removeCascade(level, code);
    this.syncUnitUsage();
    return of(void 0).pipe(delay(LATENCY_MS));
  }

  private wrap<T>(data: T): Observable<T> {
    return of(data).pipe(delay(LATENCY_MS));
  }

  private syncUnitUsage(): void {
    this.units.markInUse(this.store.usedUnitCodes());
  }
}
