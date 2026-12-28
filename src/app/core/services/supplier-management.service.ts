import { Injectable } from '@angular/core';

export type SupplierStatus = 'active' | 'inactive';
export type SupplierType = 'company' | 'individual';

export interface Supplier {
  id: number;
  code: string;
  name: string;
  type: SupplierType;
  nationalId: string;
  economicCode: string;
  contactPerson: string;
  phone: string;
  mobile: string;
  email: string;
  address: string;
  paymentTermDays: number;
  status: SupplierStatus;
  notes: string;
}

@Injectable({ providedIn: 'root' })
export class SupplierManagementService {
  private readonly storageKey = 'wms-suppliers-v1';
  private readonly activeNamesKey = 'wms-supplier-active-name-index-v1';

  private readonly samples: Supplier[] = [
    { id: 1, code: 'SUP-0001', name: 'شرکت پخش بهران', type: 'company', nationalId: '', economicCode: '', contactPerson: '', phone: '', mobile: '', email: '', address: '', paymentTermDays: 30, status: 'active', notes: '' },
    { id: 2, code: 'SUP-0002', name: 'پارس فیلتر', type: 'company', nationalId: '', economicCode: '', contactPerson: '', phone: '', mobile: '', email: '', address: '', paymentTermDays: 30, status: 'active', notes: '' },
    { id: 3, code: 'SUP-0003', name: 'صنایع روغن ایران', type: 'company', nationalId: '', economicCode: '', contactPerson: '', phone: '', mobile: '', email: '', address: '', paymentTermDays: 45, status: 'active', notes: '' },
    { id: 4, code: 'SUP-0004', name: 'بازرگانی آریا قطعه', type: 'company', nationalId: '', economicCode: '', contactPerson: '', phone: '', mobile: '', email: '', address: '', paymentTermDays: 15, status: 'active', notes: '' },
    { id: 5, code: 'SUP-0005', name: 'شرکت تولید نیروگستر', type: 'company', nationalId: '', economicCode: '', contactPerson: '', phone: '', mobile: '', email: '', address: '', paymentTermDays: 30, status: 'active', notes: '' },
  ];

  constructor() {
    if (localStorage.getItem(this.storageKey) === null) {
      this.persist(this.samples.map((item) => ({ ...item })));
    }
    this.syncActiveNames(this.getAll());
  }

  getAll(): Supplier[] {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (raw === null) return this.samples.map((item) => ({ ...item }));
      const values = JSON.parse(raw);
      return Array.isArray(values) ? values.map((item) => ({ ...item })) : this.samples.map((item) => ({ ...item }));
    } catch {
      return this.samples.map((item) => ({ ...item }));
    }
  }

  save(supplier: Supplier): Supplier {
    const values = this.getAll();
    const duplicate = values.find((item) =>
      item.id !== supplier.id &&
      ((!!supplier.nationalId.trim() && item.nationalId.trim() === supplier.nationalId.trim()) ||
        item.name.trim().toLocaleLowerCase() === supplier.name.trim().toLocaleLowerCase())
    );
    if (duplicate) {
      throw new Error(
        supplier.nationalId.trim() && duplicate.nationalId === supplier.nationalId
          ? 'تأمین‌کننده‌ای با این شناسه ملی قبلاً ثبت شده است.'
          : 'تأمین‌کننده‌ای با این نام قبلاً ثبت شده است.',
      );
    }

    const index = values.findIndex((item) => item.id === supplier.id);
    const saved = { ...supplier, name: supplier.name.trim(), code: supplier.code.trim() };
    if (index >= 0) values[index] = saved;
    else values.unshift(saved);

    this.persist(values);
    this.syncActiveNames(values);
    return { ...saved };
  }

  setStatus(id: number, status: SupplierStatus): void {
    const values = this.getAll().map((item) => item.id === id ? { ...item, status } : item);
    this.persist(values);
    this.syncActiveNames(values);
  }

  nextId(): number {
    return Math.max(0, ...this.getAll().map((item) => item.id)) + 1;
  }

  nextCode(): string {
    const next = Math.max(
      0,
      ...this.getAll().map((item) => Number(item.code.match(/\d+$/)?.[0] ?? 0)),
    ) + 1;
    return `SUP-${String(next).padStart(4, '0')}`;
  }

  private syncActiveNames(values: Supplier[]): void {
    const names = values
      .filter((item) => item.status === 'active')
      .map((item) => item.name.trim())
      .filter(Boolean);
    localStorage.setItem(this.activeNamesKey, JSON.stringify([...new Set(names)]));
  }

  private persist(values: Supplier[]): void {
    localStorage.setItem(this.storageKey, JSON.stringify(values));
  }
}
