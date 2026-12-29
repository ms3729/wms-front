import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ProductTreeMockService } from '../../core/services/product-tree.mock.service';
import { CodingSearchHit } from '../../core/models/coding.models';
import { DocumentLookupService, type DocumentLineItem } from '../../core/services/document-lookup.service';

type OperationKind = 'picking' | 'packing' | 'quality';
type QualityDecision = 'pending' | 'accepted' | 'quarantine' | 'rejected';

interface OperationConfig {
  kind: OperationKind;
  title: string;
  description: string;
  prefix: string;
  action: string;
}

interface OperationItem {
  productCode: string;
  productName: string;
  unit: string;
  quantity: number;
  location: string;
  lotNumber: string;
  expiryDate: string;
  decision: QualityDecision;
  note: string;
}

interface OperationRecord {
  id: string;
  number: string;
  kind: OperationKind;
  createdAt: string;
  header: Record<string, string>;
  items: OperationItem[];
  status: string;
}

@Component({
  selector: 'app-warehouse-operations',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './warehouse-operations.component.html',
  styleUrl: './warehouse-operations.component.scss',
})
export class WarehouseOperationsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly productService = inject(ProductTreeMockService);
  private readonly operationStorageKey = 'wms-priority2-operations-v1';
  private readonly documentLookup = inject(DocumentLookupService);
  private nextId = 1;

  readonly configs: Record<OperationKind, OperationConfig> = {
    picking: { kind: 'picking', title: 'برداشت کالا (Picking)', description: 'جمع‌آوری اقلام سفارش از لوکیشن‌های انبار برای آماده‌سازی خروج.', prefix: 'PK', action: 'ثبت عملیات برداشت' },
    packing: { kind: 'packing', title: 'بسته‌بندی و ارسال', description: 'تجمیع اقلام برداشت‌شده، ثبت بسته‌ها و اطلاعات تحویل به حمل‌کننده.', prefix: 'SH', action: 'ثبت بسته‌بندی و ارسال' },
    quality: { kind: 'quality', title: 'کنترل کیفیت و قرنطینه', description: 'ثبت نتیجه بازرسی اقلام ورودی و تعیین وضعیت پذیرش، قرنطینه یا رد کالا.', prefix: 'QC', action: 'ثبت نتیجه کنترل کیفیت' },
  };

  config = this.configs.picking;
  warehouses: string[] = [];
  locations: string[] = [];
  records: OperationRecord[] = [];
  items: OperationItem[] = [];
  header: Record<string, string> = {};
  productQuery = '';
  productHits: CodingSearchHit[] = [];
  searchBusy = false;
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  searchTerm = '';
  toast = '';
  showForm = false;
  listPage = 1;
  readonly pageSize = 8;
  orderSuggestions: string[] = [];
  receiptSuggestions: string[] = [];
  supplierSuggestions: string[] = [];
  private loadedDocumentKey = '';
  readonly sampleProducts = [
    { code: '02010101', name: 'فیلتر اصلی', unit: 'عدد' },
    { code: '02010201', name: 'فیلتر هوا', unit: 'عدد' },
    { code: '03010101', name: 'روغن موتور 10W-40', unit: 'لیتر' },
    { code: '0101010101', name: 'مواد اولیه', unit: 'کیلوگرم' },
  ];

  ngOnInit(): void {
    this.loadWarehousesAndLocations();
    this.loadRecords();
    this.route.data.subscribe((data) => {
      const kind = data['kind'] as OperationKind;
      this.config = this.configs[kind] ?? this.configs.picking;
      this.resetForm();
      this.searchTerm = '';
      this.listPage = 1;
    });
  }

  get filteredRecords(): OperationRecord[] {
    const term = this.searchTerm.trim().toLocaleLowerCase();
    return this.records.filter((record) => record.kind === this.config.kind)
      .filter((record) => !term || [record.number, ...Object.values(record.header), ...record.items.map((item) => item.productName + item.productCode)]
        .some((value) => String(value).toLocaleLowerCase().includes(term)));
  }

  onOrderNumberChange(): void {
    const number = this.header['orderNumber'] ?? '';
    if (this.loadedDocumentKey !== `order:${number}`) this.clearLoadedDocumentItems();
    this.orderSuggestions = this.documentLookup.searchOrders(number);
  }

  onReceiptNumberChange(): void {
    const number = this.header['sourceDocument'] ?? '';
    if (this.loadedDocumentKey !== `receipt:${number}`) this.clearLoadedDocumentItems();
    this.receiptSuggestions = this.documentLookup.searchReceipts(number);
  }

  onSupplierSearch(query: string): void {
    this.supplierSuggestions = this.documentLookup.searchSuppliers(query);
  }

  selectSupplier(name: string): void {
    this.header['supplier'] = name;
    this.supplierSuggestions = [];
  }

  selectOrder(number: string): void {
    this.header['orderNumber'] = number;
    this.orderSuggestions = [];
    this.loadedDocumentKey = `order:${number}`;
    this.loadDocumentItems(this.documentLookup.getOrderItems(number));
  }

  selectReceipt(number: string): void {
    this.header['sourceDocument'] = number;
    this.receiptSuggestions = [];
    this.loadedDocumentKey = `receipt:${number}`;
    this.loadDocumentItems(this.documentLookup.getReceiptItems(number));
  }

  private loadDocumentItems(sourceItems: DocumentLineItem[]): void {
    this.items = sourceItems.map((item) => ({
      productCode: item.productCode,
      productName: item.productName,
      unit: item.unit ?? 'عدد',
      quantity: Number(item.quantity) || 0,
      location: this.locations[0] ?? 'محل دریافت',
      lotNumber: '',
      expiryDate: '',
      decision: 'pending' as QualityDecision,
      note: '',
    }));
    this.productQuery = '';
    this.productHits = [];
  }

  private clearLoadedDocumentItems(): void {
    if (!this.loadedDocumentKey) return;
    this.loadedDocumentKey = '';
    this.items = [];
  }

  closeDocumentSuggestions(): void {
    window.setTimeout(() => {
      this.orderSuggestions = [];
      this.receiptSuggestions = [];
      this.supplierSuggestions = [];
    }, 150);
  }

  get totalPages(): number { return Math.max(1, Math.ceil(this.filteredRecords.length / this.pageSize)); }
  get pageNumbers(): number[] { return Array.from({ length: this.totalPages }, (_, index) => index + 1); }
  get pagedRecords(): OperationRecord[] { const start = (this.listPage - 1) * this.pageSize; return this.filteredRecords.slice(start, start + this.pageSize); }
  get listRangeEnd(): number { return Math.min(this.listPage * this.pageSize, this.filteredRecords.length); }
  onSearchChange(): void { this.listPage = 1; }
  goToPage(page: number): void { if (page >= 1 && page <= this.totalPages) this.listPage = page; }
  openForm(): void { this.resetForm(); this.showForm = true; }
  closeForm(): void { this.showForm = false; this.resetForm(); }

  get totalQuantity(): number {
    return this.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  }

  get canSubmit(): boolean {
    if (!this.items.length || this.items.some((item) => !item.productCode || Number(item.quantity) <= 0)) return false;
    if (this.config.kind === 'picking' && (!this.documentLookup.hasOrder(this.header['orderNumber'] ?? '') || !this.header['picker']?.trim())) return false;
    if (this.config.kind === 'packing' && (!this.documentLookup.hasOrder(this.header['orderNumber'] ?? '') || !this.header['packer']?.trim() || !this.header['packageType'])) return false;
    if (this.config.kind === 'quality' && (!this.documentLookup.hasReceipt(this.header['sourceDocument'] ?? '') || !this.header['inspector']?.trim() || this.items.some((item) => item.decision === 'pending'))) return false;
    return true;
  }

  onProductQueryChange(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    const query = this.productQuery.trim();
    if (!query) { this.productHits = []; this.searchBusy = false; return; }
    this.searchBusy = true;
    this.searchTimer = setTimeout(() => {
      this.productService.search(query).subscribe((hits) => {
        this.productHits = hits.filter((hit) => hit.item.code.toLowerCase().includes(query.toLowerCase())
          || hit.item.name.toLowerCase().includes(query.toLowerCase())).slice(0, 8);
        this.searchBusy = false;
      });
    }, 160);
  }

  addProduct(hit: CodingSearchHit): void {
    this.addItem(hit.item.code, hit.item.name);
  }

  addSampleProduct(product: { code: string; name: string; unit: string }): void {
    this.addItem(product.code, product.name, product.unit);
  }

  private addItem(code: string, name: string, unit = 'عدد'): void {
    if (this.items.some((item) => item.productCode === code)) {
      this.notify('این کالا قبلاً به عملیات اضافه شده است.');
      return;
    }
    this.items.push({ productCode: code, productName: name, unit, quantity: 1, location: this.locations[0] ?? 'محل دریافت', lotNumber: '', expiryDate: '', decision: 'pending', note: '' });
    this.productQuery = '';
    this.productHits = [];
  }

  removeItem(index: number): void {
    this.items.splice(index, 1);
  }

  resetForm(): void {
    this.header = {
      warehouse: this.warehouses[0] ?? '',
      documentDate: new Date().toISOString().slice(0, 10),
      orderNumber: '',
      picker: '',
      packer: '',
      inspector: '',
      packageType: 'کارتن',
    };
    this.items = [];
    this.orderSuggestions = [];
    this.receiptSuggestions = [];
    this.supplierSuggestions = [];
    this.loadedDocumentKey = '';
    this.productQuery = '';
    this.productHits = [];
  }

  saveOperation(): void {
    if (!this.canSubmit) {
      this.notify('فیلدهای اجباری را تکمیل کنید و اقلام معتبر را وارد کنید.');
      return;
    }
    const id = String(this.nextId++).padStart(5, '0');
    const record: OperationRecord = {
      id,
      number: `${this.config.prefix}-${new Date().getFullYear()}-${id}`,
      kind: this.config.kind,
      createdAt: new Date().toISOString(),
      header: { ...this.header },
      items: this.items.map((item) => ({ ...item })),
      status: this.config.kind === 'quality' ? this.qualityStatusLabel() : 'ثبت محلی',
    };
    this.records = [record, ...this.records];
    this.persistRecords();
    this.closeForm();
    this.listPage = 1;
    this.notify('عملیات در حافظه مرورگر ثبت شد؛ موجودی واقعی هنوز تغییر نمی‌کند.');
  }

  deleteRecord(record: OperationRecord): void {
    if (!window.confirm(`سند ${record.number} حذف شود؟`)) return;
    this.records = this.records.filter((item) => item.id !== record.id);
    this.persistRecords();
    this.listPage = Math.min(this.listPage, this.totalPages);
  }

  qualityStatusLabel(): string {
    const decisions = this.items.map((item) => item.decision);
    if (decisions.every((value) => value === 'accepted')) return 'تأیید کامل';
    if (decisions.every((value) => value === 'rejected')) return 'رد کامل';
    if (decisions.some((value) => value === 'quarantine')) return 'دارای اقلام قرنطینه';
    return 'تأیید/رد ترکیبی';
  }

  decisionLabel(decision: QualityDecision): string {
    return ({ pending: 'در انتظار بررسی', accepted: 'تأیید', quarantine: 'قرنطینه', rejected: 'رد' })[decision];
  }

  private loadWarehousesAndLocations(): void {
    try {
      const raw = localStorage.getItem('wms-warehouse-location-editor-v3');
      if (raw) {
        const data = JSON.parse(raw) as Array<any>;
        this.warehouses = [...new Set(data.map((warehouse) => String(warehouse.name ?? '').trim()).filter(Boolean))];
        const found: string[] = [];
        const visit = (value: any, path: string): void => {
          if (!value || typeof value !== 'object') return;
          if (Array.isArray(value)) { value.forEach((item) => visit(item, path)); return; }
          const label = String(value.name ?? value.code ?? '').trim();
          const nextPath = label ? (path ? `${path} / ${label}` : label) : path;
          if (value.id && (value.slots || value.goods || value.allowedProducts)) found.push(nextPath || String(value.id));
          Object.entries(value).forEach(([key, child]) => {
            if (['name', 'code', 'id', 'goods', 'allowedProducts'].includes(key)) return;
            if (Array.isArray(child) || (child && typeof child === 'object')) visit(child, nextPath);
          });
        };
        data.forEach((warehouse) => visit(warehouse, ''));
        this.locations = [...new Set(found)];
      }
    } catch { /* use demo locations */ }
    if (!this.warehouses.length) this.warehouses = ['انبار مرکزی', 'انبار قطعات', 'انبار مواد مصرفی'];
    if (!this.locations.length) this.locations = ['دریافت / موقت', 'طبقه اول / ردیف A / قفسه ۱ / خانه ۱', 'طبقه اول / ردیف A / قفسه ۱ / خانه ۲'];
  }

  private loadRecords(): void {
    try {
      const saved = JSON.parse(localStorage.getItem(this.operationStorageKey) ?? '[]');
      this.records = Array.isArray(saved) ? saved : [];
      this.nextId = this.records.reduce((max, record) => Math.max(max, Number(record.id) || 0), 0) + 1;
    } catch { this.records = []; }
  }

  private persistRecords(): void { localStorage.setItem(this.operationStorageKey, JSON.stringify(this.records)); }

  private notify(message: string): void {
    this.toast = message;
    window.setTimeout(() => { this.toast = ''; }, 3200);
  }
}
