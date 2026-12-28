import { Injectable, inject } from '@angular/core';
import { SupplierManagementService } from './supplier-management.service';

export interface DocumentLineItem {
  productCode: string;
  productName: string;
  quantity: number;
  unit?: string;
  unitPrice?: number;
  requiredDate?: string;
}

type DocumentItemsIndex = Record<string, DocumentLineItem[]>;

@Injectable({ providedIn: 'root' })
export class DocumentLookupService {
  private readonly orderKey = 'wms-document-order-index-v1';
  private readonly receiptKey = 'wms-document-receipt-index-v1';
  private readonly orderItemsKey = 'wms-document-order-items-v1';
  private readonly receiptItemsKey = 'wms-document-receipt-items-v1';
  private readonly supplierKey = 'wms-supplier-name-index-v1';
  private readonly supplierManagement = inject(SupplierManagementService);

  private readonly sampleOrders: DocumentItemsIndex = {
    'PO-1403-001': [{ productCode: '0101010101', productName: 'بچ ۱۴۰۳-۰۱', quantity: 5000, unit: 'کیلوگرم', requiredDate: '1403/10/05' }],
    'PO-1403-002': [
      { productCode: '02010101', productName: 'فیلتر اصلی', quantity: 50, unit: 'عدد', requiredDate: '1403/09/30' },
      { productCode: '03010101', productName: 'گرانروی ۱۰W-40', quantity: 100, unit: 'لیتر', requiredDate: '1403/10/01' },
    ],
  };

  private readonly sampleReceipts: DocumentItemsIndex = {
    'RC-1403-001': [{ productCode: '03010101', productName: 'گرانروی ۱۰W-40', quantity: 80, unit: 'لیتر', unitPrice: 420000 }],
    'RC-1403-002': [
      { productCode: '02010101', productName: 'فیلتر اصلی', quantity: 40, unit: 'عدد', unitPrice: 185000 },
      { productCode: '02010201', productName: 'فیلتر هوا', quantity: 25, unit: 'عدد', unitPrice: 96000 },
    ],
    'RC-1403-003': [{ productCode: '0101010101', productName: 'بچ ۱۴۰۳-۰۱', quantity: 1200, unit: 'کیلوگرم', unitPrice: 18500 }],
    'RC-1403-004': [{ productCode: '03010101', productName: 'گرانروی ۱۰W-40', quantity: 30, unit: 'لیتر', unitPrice: 390000 }],
    'RC-1403-005': [{ productCode: '02010101', productName: 'فیلتر اصلی', quantity: 12, unit: 'عدد', unitPrice: 190000 }],
    'RC-1403-006': [{ productCode: '0101010101', productName: 'بچ ۱۴۰۳-۰۱', quantity: 5000, unit: 'کیلوگرم', unitPrice: 18500 }],
    'RC-1403-007': [{ productCode: '02010201', productName: 'فیلتر هوا', quantity: 18, unit: 'عدد', unitPrice: 98000 }],
    'RC-1403-008': [{ productCode: '03010101', productName: 'گرانروی ۱۰W-40', quantity: 15, unit: 'لیتر', unitPrice: 425000 }],
  };

  private readonly sampleSuppliers = [
    'شرکت پخش بهران',
    'پارس فیلتر',
    'صنایع روغن ایران',
    'بازرگانی آریا قطعه',
    'شرکت تولید نیروگستر',
  ];

  searchOrders(query: string): string[] { return this.search(this.readNames(this.orderKey, Object.keys(this.sampleOrders)), query); }
  searchReceipts(query: string): string[] { return this.search(this.readNames(this.receiptKey, Object.keys(this.sampleReceipts)), query); }
  searchSuppliers(query: string): string[] {
    const values = this.supplierManagement.getAll()
      .filter((supplier) => supplier.status === 'active')
      .map((supplier) => supplier.name);
    return query.trim() ? this.search(values, query) : values;
  }

  hasOrder(number: string): boolean { return this.searchOrders(number).some((item) => item.toLowerCase() === number.trim().toLowerCase()); }
  hasReceipt(number: string): boolean { return this.searchReceipts(number).some((item) => item.toLowerCase() === number.trim().toLowerCase()); }

  getOrderItems(number: string): DocumentLineItem[] { return this.readItems(this.orderItemsKey, this.sampleOrders, number); }
  getReceiptItems(number: string): DocumentLineItem[] { return this.readItems(this.receiptItemsKey, this.sampleReceipts, number); }

  registerOrder(number: string, items: DocumentLineItem[]): void {
    this.addName(this.orderKey, Object.keys(this.sampleOrders), number);
    this.writeItems(this.orderItemsKey, this.sampleOrders, number, items);
  }

  registerReceipt(number: string, items: DocumentLineItem[], supplier?: string): void {
    this.addName(this.receiptKey, Object.keys(this.sampleReceipts), number);
    this.writeItems(this.receiptItemsKey, this.sampleReceipts, number, items);
    if (supplier?.trim()) this.registerSupplier(supplier);
  }

  removeOrder(number: string): void {
    this.removeName(this.orderKey, Object.keys(this.sampleOrders), number);
    this.removeItems(this.orderItemsKey, number);
  }

  removeReceipt(number: string): void {
    this.removeName(this.receiptKey, Object.keys(this.sampleReceipts), number);
    this.removeItems(this.receiptItemsKey, number);
  }

  registerSupplier(name: string): void { this.addName(this.supplierKey, this.sampleSuppliers, name); }

  private search(values: string[], query: string): string[] {
    const term = query.trim().toLocaleLowerCase();
    return term ? values.filter((value) => value.toLocaleLowerCase().includes(term)) : [];
  }

  private readNames(key: string, defaults: string[]): string[] {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return [...defaults];
      const values = JSON.parse(raw);
      return [...new Set((Array.isArray(values) ? values : []).map((value) => String(value).trim()).filter(Boolean))];
    } catch { return [...defaults]; }
  }

  private addName(key: string, defaults: string[], value: string): void {
    const name = value.trim();
    if (!name) return;
    const values = this.readNames(key, defaults);
    if (!values.some((item) => item.toLocaleLowerCase() === name.toLocaleLowerCase())) values.push(name);
    localStorage.setItem(key, JSON.stringify(values));
  }

  private removeName(key: string, defaults: string[], value: string): void {
    const target = value.trim().toLocaleLowerCase();
    const values = this.readNames(key, defaults).filter((item) => item.toLocaleLowerCase() !== target);
    localStorage.setItem(key, JSON.stringify(values));
  }

  private readItems(key: string, defaults: DocumentItemsIndex, number: string): DocumentLineItem[] {
    const normalized = number.trim().toLocaleLowerCase();
    if (!normalized) return [];
    try {
      const raw = localStorage.getItem(key);
      const stored = raw ? JSON.parse(raw) as DocumentItemsIndex : {};
      const found = Object.keys(stored).find((item) => item.toLocaleLowerCase() === normalized);
      const fallback = Object.keys(defaults).find((item) => item.toLocaleLowerCase() === normalized);
      const items = found ? stored[found] : fallback ? defaults[fallback] : [];
      return Array.isArray(items) ? items.map((item) => ({ ...item })) : [];
    } catch {
      const fallback = Object.keys(defaults).find((item) => item.toLocaleLowerCase() === normalized);
      return fallback ? defaults[fallback].map((item) => ({ ...item })) : [];
    }
  }

  private writeItems(key: string, defaults: DocumentItemsIndex, number: string, items: DocumentLineItem[]): void {
    const value = number.trim();
    if (!value) return;
    let stored: DocumentItemsIndex = {};
    try {
      const raw = localStorage.getItem(key);
      stored = raw ? JSON.parse(raw) as DocumentItemsIndex : {};
    } catch { stored = {}; }
    const previous = Object.keys(stored).find((item) => item.toLocaleLowerCase() === value.toLocaleLowerCase());
    stored[previous ?? value] = items.map((item) => ({ ...item }));
    localStorage.setItem(key, JSON.stringify(stored));
  }

  private removeItems(key: string, number: string): void {
    const target = number.trim().toLocaleLowerCase();
    let stored: DocumentItemsIndex = {};
    try {
      const raw = localStorage.getItem(key);
      stored = raw ? JSON.parse(raw) as DocumentItemsIndex : {};
    } catch { stored = {}; }
    const keyToRemove = Object.keys(stored).find((item) => item.toLocaleLowerCase() === target);
    if (keyToRemove) delete stored[keyToRemove];
    localStorage.setItem(key, JSON.stringify(stored));
  }
}
