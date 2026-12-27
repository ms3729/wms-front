import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ProductTreeMockService } from '../../core/services/product-tree.mock.service';
import { CodingSearchHit } from '../../core/models/coding.models';

type OperationKind = 'putaway' | 'picking' | 'packing' | 'quality' | 'labels';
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

interface LabelRecord {
  id: string;
  code: string;
  targetType: string;
  title: string;
  location: string;
  createdAt: string;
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
  private readonly labelStorageKey = 'wms-label-registry-v1';
  private nextId = 1;

  readonly configs: Record<OperationKind, OperationConfig> = {
    putaway: { kind: 'putaway', title: 'جانمایی کالا', description: 'انتقال کالای دریافت‌شده از محل موقت دریافت به لوکیشن قطعی انبار.', prefix: 'PA', action: 'ثبت جانمایی' },
    picking: { kind: 'picking', title: 'برداشت کالا (Picking)', description: 'جمع‌آوری اقلام سفارش از لوکیشن‌های انبار برای آماده‌سازی خروج.', prefix: 'PK', action: 'ثبت عملیات برداشت' },
    packing: { kind: 'packing', title: 'بسته‌بندی و ارسال', description: 'تجمیع اقلام برداشت‌شده، ثبت بسته‌ها و اطلاعات تحویل به حمل‌کننده.', prefix: 'SH', action: 'ثبت بسته‌بندی و ارسال' },
    quality: { kind: 'quality', title: 'کنترل کیفیت و قرنطینه', description: 'ثبت نتیجه بازرسی اقلام ورودی و تعیین وضعیت پذیرش، قرنطینه یا رد کالا.', prefix: 'QC', action: 'ثبت نتیجه کنترل کیفیت' },
    labels: { kind: 'labels', title: 'مدیریت بارکد و برچسب', description: 'تعریف شناسه کالا، لوکیشن یا پالت و ایجاد سوابق برچسب قابل چاپ.', prefix: 'LB', action: 'ایجاد برچسب‌ها' },
  };

  config = this.configs.putaway;
  warehouses: string[] = [];
  locations: string[] = [];
  records: OperationRecord[] = [];
  labels: LabelRecord[] = [];
  items: OperationItem[] = [];
  header: Record<string, string> = {};
  productQuery = '';
  productHits: CodingSearchHit[] = [];
  searchBusy = false;
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  searchTerm = '';
  toast = '';
  showForm = true;
  labelPreview: LabelRecord[] = [];
  readonly sampleProducts = [
    { code: '02010101', name: 'فیلتر اصلی', unit: 'عدد' },
    { code: '02010201', name: 'فیلتر هوا', unit: 'عدد' },
    { code: '03010101', name: 'روغن موتور 10W-40', unit: 'لیتر' },
    { code: '0101010101', name: 'مواد اولیه', unit: 'کیلوگرم' },
  ];

  ngOnInit(): void {
    this.loadWarehousesAndLocations();
    this.loadRecords();
    this.loadLabels();
    this.route.data.subscribe((data) => {
      const kind = data['kind'] as OperationKind;
      this.config = this.configs[kind] ?? this.configs.putaway;
      this.resetForm();
    });
  }

  get filteredRecords(): OperationRecord[] {
    const term = this.searchTerm.trim().toLocaleLowerCase();
    return this.records.filter((record) => record.kind === this.config.kind)
      .filter((record) => !term || [record.number, ...Object.values(record.header), ...record.items.map((item) => item.productName + item.productCode)]
        .some((value) => String(value).toLocaleLowerCase().includes(term)));
  }

  get filteredLabels(): LabelRecord[] {
    const term = this.searchTerm.trim().toLocaleLowerCase();
    return this.labels.filter((label) => !term || [label.code, label.title, label.location, label.targetType]
      .some((value) => String(value).toLocaleLowerCase().includes(term)));
  }

  get totalQuantity(): number {
    return this.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  }

  get canSubmit(): boolean {
    if (this.config.kind === 'labels') {
      return !!this.header['labelTitle']?.trim() && Number.isInteger(Number(this.header['labelCount'])) && Number(this.header['labelCount']) > 0 && Number(this.header['labelCount']) <= 200;
    }
    if (!this.items.length || this.items.some((item) => !item.productCode || Number(item.quantity) <= 0)) return false;
    if (this.config.kind === 'putaway' && (!this.header['sourceDocument']?.trim() || !this.header['operator']?.trim() || this.items.some((item) => !item.location))) return false;
    if (this.config.kind === 'picking' && (!this.header['orderNumber']?.trim() || !this.header['picker']?.trim())) return false;
    if (this.config.kind === 'packing' && (!this.header['orderNumber']?.trim() || !this.header['packer']?.trim() || !this.header['packageType'])) return false;
    if (this.config.kind === 'quality' && (!this.header['inspector']?.trim() || this.items.some((item) => item.decision === 'pending'))) return false;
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
      sourceLocation: 'محل دریافت',
      orderNumber: '',
      operator: '',
      picker: '',
      packer: '',
      inspector: '',
      labelTitle: '',
      labelCount: '1',
      labelPrefix: 'WMS',
      labelTarget: 'product',
      labelFormat: 'CODE',
      packageType: 'کارتن',
    };
    this.items = [];
    this.productQuery = '';
    this.productHits = [];
    this.labelPreview = [];
  }

  saveOperation(): void {
    if (!this.canSubmit) {
      this.notify('فیلدهای اجباری را تکمیل کنید و اقلام معتبر را وارد کنید.');
      return;
    }
    if (this.config.kind === 'labels') {
      this.createLabels();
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
    this.resetForm();
    this.notify('عملیات در حافظه مرورگر ثبت شد؛ موجودی واقعی هنوز تغییر نمی‌کند.');
  }

  private createLabels(): void {
    const count = Number(this.header['labelCount']);
    const prefix = (this.header['labelPrefix'] || 'WMS').trim().toUpperCase();
    const start = this.labels.reduce((max, label) => Math.max(max, Number(label.code.split('-').pop()) || 0), 0) + 1;
    const targetType = this.header['labelTarget'];
    const created = Array.from({ length: count }, (_, index) => {
      const serial = String(start + index).padStart(6, '0');
      const code = `${prefix}-${serial}`;
      return {
        id: code, code, targetType, title: this.header['labelTitle'],
        location: this.header['warehouse'] || '', createdAt: new Date().toISOString(),
      };
    });
    this.labels = [...created, ...this.labels];
    this.labelPreview = created;
    this.persistLabels();
    this.notify(`${count} شناسه برچسب ایجاد شد. برای چاپ از دکمه چاپ استفاده کنید.`);
  }

  printLabels(): void {
    if (!this.labelPreview.length) return;
    window.print();
  }

  deleteRecord(record: OperationRecord): void {
    if (!window.confirm(`سند ${record.number} حذف شود؟`)) return;
    this.records = this.records.filter((item) => item.id !== record.id);
    this.persistRecords();
  }

  deleteLabel(label: LabelRecord): void {
    if (!window.confirm(`برچسب ${label.code} حذف شود؟`)) return;
    this.labels = this.labels.filter((item) => item.id !== label.id);
    this.labelPreview = this.labelPreview.filter((item) => item.id !== label.id);
    this.persistLabels();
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

  private loadLabels(): void {
    try {
      const saved = JSON.parse(localStorage.getItem(this.labelStorageKey) ?? '[]');
      this.labels = Array.isArray(saved) ? saved : [];
    } catch { this.labels = []; }
  }

  private persistRecords(): void { localStorage.setItem(this.operationStorageKey, JSON.stringify(this.records)); }
  private persistLabels(): void { localStorage.setItem(this.labelStorageKey, JSON.stringify(this.labels)); }

  private notify(message: string): void {
    this.toast = message;
    window.setTimeout(() => { this.toast = ''; }, 3200);
  }
}
