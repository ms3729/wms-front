import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ProductTreeMockService } from '../../core/services/product-tree.mock.service';
import { CodingSearchHit } from '../../core/models/coding.models';

type InventoryDocumentKind = 'issue' | 'transfer' | 'adjustment' | 'stocktake' | 'return-consumption' | 'return-supplier';
type InventoryDocumentStatus = 'draft' | 'registered';

interface DocumentConfig {
  kind: InventoryDocumentKind;
  title: string;
  description: string;
  numberPrefix: string;
  warehouseLabel: string;
  submitLabel: string;
}

interface InventoryDocumentItem {
  productCode: string;
  productName: string;
  unit: string;
  quantity: number;
  countedQuantity: number;
  systemQuantity: number;
  unitCost: number;
  note: string;
}

interface InventoryDocument {
  id: string;
  number: string;
  kind: InventoryDocumentKind;
  title: string;
  createdAt: string;
  status: InventoryDocumentStatus;
  header: Record<string, string>;
  items: InventoryDocumentItem[];
  totalQuantity: number;
}

@Component({
  selector: 'app-inventory-document',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './inventory-document.component.html',
  styleUrl: './inventory-document.component.scss',
})
export class InventoryDocumentComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly products = inject(ProductTreeMockService);
  private readonly storageKey = 'wms-priority-inventory-documents-v1';
  private nextId = 1;

  readonly configs: Record<InventoryDocumentKind, DocumentConfig> = {
    issue: { kind: 'issue', title: 'حواله خروج قطعی کالا', description: 'ثبت تحویل قطعی کالا از انبار به واحد یا شخص درخواست‌کننده.', numberPrefix: 'IS', warehouseLabel: 'انبار مبدا', submitLabel: 'ثبت حواله خروج' },
    transfer: { kind: 'transfer', title: 'انتقال بین انبارها', description: 'ثبت انتقال کالا از یک انبار به انبار دیگر با حفظ ردیابی سند.', numberPrefix: 'TR', warehouseLabel: 'انبار مبدا', submitLabel: 'ثبت انتقال' },
    adjustment: { kind: 'adjustment', title: 'تعدیل موجودی', description: 'ثبت اصلاح افزایشی یا کاهشی موجودی با علت و مستندات.', numberPrefix: 'AD', warehouseLabel: 'انبار', submitLabel: 'ثبت تعدیل' },
    stocktake: { kind: 'stocktake', title: 'انبارگردانی', description: 'ثبت شمارش فیزیکی کالا و مقایسه با موجودی سیستمی.', numberPrefix: 'ST', warehouseLabel: 'انبار مورد شمارش', submitLabel: 'ثبت نتیجه انبارگردانی' },
    'return-consumption': { kind: 'return-consumption', title: 'برگشت کالا از مصرف به انبار', description: 'ثبت کالای مصرف‌نشده یا برگشتی از واحد مصرف‌کننده.', numberPrefix: 'RT', warehouseLabel: 'انبار مقصد', submitLabel: 'ثبت برگشت از مصرف' },
    'return-supplier': { kind: 'return-supplier', title: 'برگشت کالا به تأمین‌کننده', description: 'ثبت خروج کالا از انبار برای مرجوعی به فروشنده یا تأمین‌کننده.', numberPrefix: 'RS', warehouseLabel: 'انبار مبدا', submitLabel: 'ثبت برگشت به تأمین‌کننده' },
  };

  config = this.configs.issue;
  warehouses: string[] = [];
  documents: InventoryDocument[] = [];
  items: InventoryDocumentItem[] = [];
  header: Record<string, string> = {};
  productQuery = '';
  productHits: CodingSearchHit[] = [];
  searchBusy = false;
  searchTimer: ReturnType<typeof setTimeout> | null = null;
  searchTerm = '';
  toast = '';
  showForm = false;
  listPage = 1;
  readonly pageSize = 8;
  adjustmentDirection: 'increase' | 'decrease' = 'increase';
  readonly sampleProducts = [
    { code: '02010101', name: 'فیلتر اصلی', unit: 'عدد' },
    { code: '02010201', name: 'فیلتر هوا', unit: 'عدد' },
    { code: '03010101', name: 'روغن موتور 10W-40', unit: 'لیتر' },
    { code: '0101010101', name: 'مواد اولیه', unit: 'کیلوگرم' },
  ];

  ngOnInit(): void {
    this.route.data.subscribe((data) => {
      const kind = data['kind'] as InventoryDocumentKind;
      this.config = this.configs[kind] ?? this.configs.issue;
      this.resetForm();
      this.searchTerm = '';
      this.listPage = 1;
    });
    this.loadWarehouses();
    this.loadDocuments();
  }

  get filteredDocuments(): InventoryDocument[] {
    const term = this.searchTerm.trim().toLocaleLowerCase();
    return this.documents
      .filter((document) => document.kind === this.config.kind)
      .filter((document) => !term || [
        document.number, document.title, ...Object.values(document.header),
        ...document.items.flatMap((item) => [item.productCode, item.productName]),
      ].some((value) => String(value).toLocaleLowerCase().includes(term)));
  }

  get totalPages(): number { return Math.max(1, Math.ceil(this.filteredDocuments.length / this.pageSize)); }
  get pageNumbers(): number[] { return Array.from({ length: this.totalPages }, (_, index) => index + 1); }
  get pagedDocuments(): InventoryDocument[] { const start = (this.listPage - 1) * this.pageSize; return this.filteredDocuments.slice(start, start + this.pageSize); }
  get listRangeEnd(): number { return Math.min(this.listPage * this.pageSize, this.filteredDocuments.length); }
  onSearchChange(): void { this.listPage = 1; }
  goToPage(page: number): void { if (page >= 1 && page <= this.totalPages) this.listPage = page; }

  openForm(): void { this.resetForm(); this.showForm = true; }
  closeForm(): void { this.showForm = false; this.resetForm(); }

  get totalItems(): number {
    return this.items.length;
  }

  get totalQuantity(): number {
    return this.items.reduce((sum, item) => sum + Number(this.config.kind === 'stocktake' ? item.countedQuantity || 0 : item.quantity || 0), 0);
  }

  get canSubmit(): boolean {
    if (!this.items.length || this.items.some((item) => !item.productCode || (this.config.kind === 'stocktake' ? Number(item.countedQuantity) < 0 : Number(item.quantity) <= 0))) return false;
    if (this.config.kind === 'transfer' && (!this.header['sourceWarehouse'] || !this.header['destinationWarehouse'] || this.header['sourceWarehouse'] === this.header['destinationWarehouse'])) return false;
    if (this.config.kind === 'adjustment' && !this.header['reason']?.trim()) return false;
    if (this.config.kind === 'issue' && (!this.header['requester']?.trim() || !this.header['receiver']?.trim())) return false;
    if (this.config.kind === 'stocktake' && !this.header['countedBy']?.trim()) return false;
    if (this.config.kind === 'return-consumption' && !this.header['returnReason']?.trim()) return false;
    if (this.config.kind === 'return-supplier' && (!this.header['supplier']?.trim() || !this.header['returnReason']?.trim())) return false;
    return true;
  }

  onProductQueryChange(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    const query = this.productQuery.trim();
    if (!query) { this.productHits = []; this.searchBusy = false; return; }
    this.searchBusy = true;
    this.searchTimer = setTimeout(() => {
      this.products.search(query).subscribe((hits) => {
        this.productHits = hits
          .filter((hit) => hit.item.code.toLowerCase().includes(query.toLowerCase()) || hit.item.name.toLowerCase().includes(query.toLowerCase()))
          .slice(0, 8);
        this.searchBusy = false;
      });
    }, 160);
  }

  addProduct(hit: CodingSearchHit): void {
    this.addProductToDocument(hit.item.code, hit.item.name);
  }

  addSampleProduct(product: { code: string; name: string; unit: string }): void {
    this.addProductToDocument(product.code, product.name, product.unit);
  }

  private addProductToDocument(code: string, name: string, unit = 'عدد'): void {
    if (this.items.some((item) => item.productCode === code)) {
      this.notify('این کالا قبلاً به سند اضافه شده است.');
      return;
    }
    this.items.push({ productCode: code, productName: name, unit, quantity: 1, countedQuantity: 0, systemQuantity: 0, unitCost: 0, note: '' });
    this.productQuery = '';
    this.productHits = [];
  }

  removeItem(index: number): void {
    this.items.splice(index, 1);
  }

  resetForm(): void {
    this.header = {
      warehouse: this.warehouses[0] ?? '',
      sourceWarehouse: this.warehouses[0] ?? '',
      destinationWarehouse: this.warehouses[1] ?? this.warehouses[0] ?? '',
      documentDate: new Date().toISOString().slice(0, 10),
    };
    this.items = [];
    this.productQuery = '';
    this.productHits = [];
    this.adjustmentDirection = 'increase';
  }

  saveDocument(): void {
    if (!this.canSubmit) {
      this.notify('اطلاعات اجباری را تکمیل کنید و حداقل یک قلم معتبر به سند اضافه کنید.');
      return;
    }
    const now = new Date();
    const id = String(this.nextId++).padStart(5, '0');
    const document: InventoryDocument = {
      id,
      number: `${this.config.numberPrefix}-${now.getFullYear()}-${id}`,
      kind: this.config.kind,
      title: this.config.title,
      createdAt: now.toISOString(),
      status: 'registered',
      header: { ...this.header, adjustmentDirection: this.adjustmentDirection },
      items: this.items.map((item) => ({ ...item })),
      totalQuantity: this.totalQuantity,
    };
    this.documents = [document, ...this.documents];
    this.persistDocuments();
    this.closeForm();
    this.notify('سند در حافظه مرورگر ثبت شد. برای ثبت عملیاتی باید به API انبار متصل شود.');
  }

  deleteDocument(document: InventoryDocument): void {
    if (!window.confirm(`سند ${document.number} حذف شود؟`)) return;
    this.documents = this.documents.filter((item) => item.id !== document.id);
    this.persistDocuments();
    this.listPage = Math.min(this.listPage, this.totalPages);
    this.notify('سند از فهرست محلی حذف شد.');
  }

  documentFieldLabel(field: string): string {
    const labels: Record<string, string> = {
      warehouse: 'انبار', sourceWarehouse: 'انبار مبدا', destinationWarehouse: 'انبار مقصد',
      requester: 'درخواست‌کننده', receiver: 'تحویل‌گیرنده', department: 'واحد مصرف‌کننده',
      approvedBy: 'تأییدکننده', reason: 'علت تعدیل', countedBy: 'مسئول شمارش',
      countDate: 'تاریخ شمارش', supplier: 'تأمین‌کننده', supplierInvoice: 'شماره فاکتور',
      returnReason: 'علت برگشت', sourceDocument: 'شماره سند مبدا', documentDate: 'تاریخ سند',
    };
    return labels[field] ?? field;
  }

  documentSummary(document: InventoryDocument): string {
    const preferred = ['warehouse', 'sourceWarehouse', 'destinationWarehouse', 'requester', 'supplier', 'countedBy'];
    return preferred.filter((key) => document.header[key]).map((key) => `${this.documentFieldLabel(key)}: ${document.header[key]}`).join(' | ');
  }

  private loadWarehouses(): void {
    try {
      const raw = localStorage.getItem('wms-warehouse-location-editor-v3');
      if (raw) {
        const saved = JSON.parse(raw) as Array<{ name?: string }>;
        this.warehouses = [...new Set(saved.map((item) => item.name?.trim()).filter((name): name is string => !!name))];
      }
    } catch { /* use fallback warehouses */ }
    if (!this.warehouses.length) this.warehouses = ['انبار مرکزی', 'انبار قطعات', 'انبار مواد مصرفی'];
    this.header['warehouse'] = this.warehouses[0];
    this.header['sourceWarehouse'] = this.warehouses[0];
    this.header['destinationWarehouse'] = this.warehouses[1] ?? this.warehouses[0];
  }

  private loadDocuments(): void {
    try {
      const saved = JSON.parse(localStorage.getItem(this.storageKey) ?? '[]') as InventoryDocument[];
      this.documents = Array.isArray(saved) ? saved : [];
      this.nextId = this.documents.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
    } catch { this.documents = []; }
  }

  private persistDocuments(): void {
    localStorage.setItem(this.storageKey, JSON.stringify(this.documents));
  }

  private notify(message: string): void {
    this.toast = message;
    window.setTimeout(() => { this.toast = ''; }, 3200);
  }
}
