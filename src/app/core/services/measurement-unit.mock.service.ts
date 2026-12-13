import { Injectable } from '@angular/core';
import { Observable, delay, of, throwError } from 'rxjs';
import { MeasurementUnit } from '../models/coding.models';

const LATENCY_MS = 350;

@Injectable({ providedIn: 'root' })
export class MeasurementUnitMockService {
  private units: MeasurementUnit[] = [
    { code: 'LTR', name: 'لیتر' },
    { code: 'KG', name: 'کیلوگرم' },
    { code: 'PCS', name: 'عدد' },
    { code: 'M', name: 'متر' },
    { code: 'SET', name: 'دستگاه' },
  ];

  /** Units currently referenced by attributes/sequences — set by the tree service. */
  private inUse = new Set<string>(['LTR', 'KG', 'PCS']);

  markInUse(codes: string[]): void {
    this.inUse = new Set(codes);
  }

  getAll(): Observable<MeasurementUnit[]> {
    return of(this.cloneAll()).pipe(delay(LATENCY_MS));
  }

  getByCode(code: string): Observable<MeasurementUnit | undefined> {
    const found = this.units.find((u) => u.code === code);
    return of(found ? { ...found } : undefined).pipe(delay(LATENCY_MS));
  }

  create(unit: MeasurementUnit): Observable<MeasurementUnit> {
    if (this.units.some((u) => u.code === unit.code)) {
      return throwError(() => new Error('کد واحد تکراری است.'));
    }
    if (!unit.code.trim() || !unit.name.trim()) {
      return throwError(() => new Error('کد و نام الزامی است.'));
    }
    const created = { code: unit.code.trim().toUpperCase(), name: unit.name.trim() };
    this.units = [...this.units, created];
    return of({ ...created }).pipe(delay(LATENCY_MS));
  }

  update(code: string, patch: Pick<MeasurementUnit, 'name'>): Observable<MeasurementUnit> {
    const index = this.units.findIndex((u) => u.code === code);
    if (index < 0) {
      return throwError(() => new Error('واحد شمارش یافت نشد.'));
    }
    if (!patch.name.trim()) {
      return throwError(() => new Error('نام الزامی است.'));
    }
    const updated = { ...this.units[index], name: patch.name.trim() };
    this.units = this.units.map((u, i) => (i === index ? updated : u));
    return of({ ...updated }).pipe(delay(LATENCY_MS));
  }

  delete(code: string): Observable<void> {
    if (this.inUse.has(code)) {
      return throwError(() => new Error('این واحد در درختواره کالا استفاده شده و قابل حذف نیست.'));
    }
    if (!this.units.some((u) => u.code === code)) {
      return throwError(() => new Error('واحد شمارش یافت نشد.'));
    }
    this.units = this.units.filter((u) => u.code !== code);
    return of(void 0).pipe(delay(LATENCY_MS));
  }

  private cloneAll(): MeasurementUnit[] {
    return this.units.map((u) => ({ ...u }));
  }
}
