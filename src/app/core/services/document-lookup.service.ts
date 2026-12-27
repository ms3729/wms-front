import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class DocumentLookupService {
  private readonly orderKey = 'wms-document-order-index-v1';
  private readonly receiptKey = 'wms-document-receipt-index-v1';
  private readonly sampleOrders = ['PO-1403-001', 'PO-1403-002'];
  private readonly sampleReceipts = [
    'RC-1403-001', 'RC-1403-002', 'RC-1403-003', 'RC-1403-004',
    'RC-1403-005', 'RC-1403-006', 'RC-1403-007', 'RC-1403-008',
  ];

  searchOrders(query: string): string[] {
    return this.search(this.read(this.orderKey, this.sampleOrders), query);
  }

  searchReceipts(query: string): string[] {
    return this.search(this.read(this.receiptKey, this.sampleReceipts), query);
  }

  hasOrder(number: string): boolean { return this.read(this.orderKey, this.sampleOrders).some((item) => item.toLocaleLowerCase() === number.trim().toLocaleLowerCase()); }
  hasReceipt(number: string): boolean { return this.read(this.receiptKey, this.sampleReceipts).some((item) => item.toLocaleLowerCase() === number.trim().toLocaleLowerCase()); }

  addOrder(number: string): void { this.add(this.orderKey, this.sampleOrders, number); }
  removeOrder(number: string): void { this.remove(this.orderKey, this.sampleOrders, number); }
  addReceipt(number: string): void { this.add(this.receiptKey, this.sampleReceipts, number); }
  removeReceipt(number: string): void { this.remove(this.receiptKey, this.sampleReceipts, number); }

  private search(values: string[], query: string): string[] {
    const term = query.trim().toLocaleLowerCase();
    if (!term) return [];
    return values.filter((value) => value.toLocaleLowerCase().includes(term));
  }

  private read(key: string, defaults: string[]): string[] {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return [...defaults];
      const stored = JSON.parse(raw);
      return [...new Set((Array.isArray(stored) ? stored : [])
        .map((value) => String(value).trim()).filter(Boolean))];
    } catch { return [...defaults]; }
  }

  private add(key: string, defaults: string[], number: string): void {
    const value = number.trim();
    if (!value) return;
    const values = this.read(key, defaults);
    if (!values.some((item) => item.toLocaleLowerCase() === value.toLocaleLowerCase())) values.push(value);
    localStorage.setItem(key, JSON.stringify(values));
  }

  private remove(key: string, defaults: string[], number: string): void {
    const target = number.trim().toLocaleLowerCase();
    const values = this.read(key, defaults).filter((item) => item.toLocaleLowerCase() !== target);
    localStorage.setItem(key, JSON.stringify(values));
  }
}
