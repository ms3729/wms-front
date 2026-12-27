import { Component, inject } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { CodingSearchHit } from '../../core/models/coding.models';
import { ProductTreeMockService } from '../../core/services/product-tree.mock.service';
import { DocumentLookupService } from '../../core/services/document-lookup.service';
import { PersianDatepickerComponent } from '../../shared/persian-datepicker/persian-datepicker.component';
import { formatJalali, todayJalali } from '../../shared/jalali';
import { BarSeg, barcodeWidth, code39Bars, uniqueItemBarcode } from '../../shared/barcode';

interface BarcodeRow {
  name: string;
  productCode: string;
  barcode: string;
  bars: BarSeg[];
  width: number;
  quantity: number;
  copies: number;
}

interface BarcodeLabel {
  name: string;
  productCode: string;
  barcode: string;
  bars: BarSeg[];
  width: number;
  serial: number;
}

type PurchaseType = 'internal' | 'imported' | 'production' | 'other' | 'opening';

interface ReceiptItem {
  productCode: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

interface PurchaseInvoice {
  number: string;
  supplier: string;
  items: ReceiptItem[];
}

interface WarehouseReceipt {
  id: number;
  receiptNumber: string;
  purchaseType: PurchaseType;
  warehouse: string;
  date: string;
  invoiceNumber: string | null;
  supplier: string;
  shippingCost: number;
  items: ReceiptItem[];
}

@Component({
  selector: 'app-warehouse-receipt',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, DecimalPipe, PersianDatepickerComponent],
  templateUrl: './warehouse-receipt.component.html',
  styleUrl: './warehouse-receipt.component.scss',
})
export class WarehouseReceiptComponent {
  private readonly fb = inject(FormBuilder);
  private readonly treeService = inject(ProductTreeMockService);
  private readonly documentLookup = inject(DocumentLookupService);
  private codeTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.suppliers.forEach((supplier) => this.documentLookup.registerSupplier(supplier));
    this.receipts.forEach((receipt) => {
      if (!this.documentLookup.hasReceipt(receipt.receiptNumber)) this.documentLookup.registerReceipt(receipt.receiptNumber, receipt.items, receipt.supplier);
    });
  }

  readonly purchaseTypes: { value: PurchaseType; label: string }[] = [
    { value: 'internal', label: 'داخلی' },
    { value: 'imported', label: 'وارداتی' },
    { value: 'production', label: 'تولید' },
    { value: 'other', label: 'سایر' },
    { value: 'opening', label: 'موجودی اول دوره' },
  ];

  readonly warehouses = ['انبار مرکزی', 'انبار قطعات', 'انبار مواد مصرفی', 'انبار سوخت'];
  readonly suppliers = [
    'شرکت پخش بهران',
    'پارس فیلتر',
    'صنایع روغن ایران',
    'بازرگانی آریا قطعه',
    'شرکت تولید نیروگستر',
  ];

  readonly invoices: PurchaseInvoice[] = [
    {
      number: 'INV-1403-001',
      supplier: 'شرکت پخش بهران',
      items: [{ productCode: '03010101', productName: 'گرانروی ۱۰W-40', quantity: 80, unitPrice: 420000 }],
    },
    {
      number: 'INV-1403-002',
      supplier: 'پارس فیلتر',
      items: [
        { productCode: '02010101', productName: 'فیلتر اصلی', quantity: 40, unitPrice: 185000 },
        { productCode: '02010201', productName: 'فیلتر هوا', quantity: 25, unitPrice: 96000 },
      ],
    },
    {
      number: 'PO-1403-001',
      supplier: 'صنایع روغن ایران',
      items: [{ productCode: '0101010101', productName: 'بچ ۱۴۰۳-۰۱', quantity: 5000, unitPrice: 18500 }],
    },
  ];

  receipts: WarehouseReceipt[] = [
    { id: 1, receiptNumber: 'RC-1403-001', purchaseType: 'internal', warehouse: 'انبار مرکزی', date: '1403/09/18', invoiceNumber: 'INV-1403-001', supplier: 'شرکت پخش بهران', shippingCost: 2500000, items: [{ productCode: '03010101', productName: 'گرانروی ۱۰W-40', quantity: 80, unitPrice: 420000 }] },
    { id: 2, receiptNumber: 'RC-1403-002', purchaseType: 'imported', warehouse: 'انبار قطعات', date: '1403/09/20', invoiceNumber: 'INV-1403-002', supplier: 'پارس فیلتر', shippingCost: 1800000, items: [{ productCode: '02010101', productName: 'فیلتر اصلی', quantity: 40, unitPrice: 185000 }] },
    { id: 3, receiptNumber: 'RC-1403-003', purchaseType: 'production', warehouse: 'انبار سوخت', date: '1403/09/22', invoiceNumber: null, supplier: 'شرکت تولید نیروگستر', shippingCost: 0, items: [{ productCode: '0101010101', productName: 'بچ ۱۴۰۳-۰۱', quantity: 1200, unitPrice: 18500 }] },
    { id: 4, receiptNumber: 'RC-1403-004', purchaseType: 'opening', warehouse: 'انبار مواد مصرفی', date: '1403/01/05', invoiceNumber: null, supplier: 'صنایع روغن ایران', shippingCost: 0, items: [{ productCode: '03010101', productName: 'گرانروی ۱۰W-40', quantity: 30, unitPrice: 390000 }] },
    { id: 5, receiptNumber: 'RC-1403-005', purchaseType: 'other', warehouse: 'انبار مرکزی', date: '1403/09/25', invoiceNumber: null, supplier: 'بازرگانی آریا قطعه', shippingCost: 750000, items: [{ productCode: '02010101', productName: 'فیلتر اصلی', quantity: 12, unitPrice: 190000 }] },
    { id: 6, receiptNumber: 'RC-1403-006', purchaseType: 'internal', warehouse: 'انبار قطعات', date: '1403/09/27', invoiceNumber: 'PO-1403-001', supplier: 'صنایع روغن ایران', shippingCost: 3200000, items: [{ productCode: '0101010101', productName: 'بچ ۱۴۰۳-۰۱', quantity: 5000, unitPrice: 18500 }] },
    { id: 7, receiptNumber: 'RC-1403-007', purchaseType: 'imported', warehouse: 'انبار مرکزی', date: '1403/09/28', invoiceNumber: null, supplier: 'پارس فیلتر', shippingCost: 0, items: [{ productCode: '02010201', productName: 'فیلتر هوا', quantity: 18, unitPrice: 98000 }] },
    { id: 8, receiptNumber: 'RC-1403-008', purchaseType: 'internal', warehouse: 'انبار مواد مصرفی', date: '1403/09/29', invoiceNumber: 'INV-1403-001', supplier: 'شرکت پخش بهران', shippingCost: 1100000, items: [{ productCode: '03010101', productName: 'گرانروی ۱۰W-40', quantity: 15, unitPrice: 425000 }] },
  ];

  currentReceipt: WarehouseReceipt | null = null;
  viewingReceipt: WarehouseReceipt | null = null;
  barcodeReceipt: WarehouseReceipt | null = null;
  barcodeRows: BarcodeRow[] = [];
  printLabels: BarcodeLabel[] = [];
  printLabelCount = 0;
  printTruncated = false;
  readonly maxPrintLabels = 96;
  currentItems: ReceiptItem[] = [];
  newItemCode = '';
  toast: string | null = null;
  nextId = 9;
  searchTerm = '';
  formOpen = false;
  codeHits: CodingSearchHit[] = [];
  searchingCode = false;
  invoiceSearch = '';
  supplierSearch = '';
  invoiceOpen = false;
  supplierOpen = false;
  listPage = 1;
  itemsPage = 1;
  readonly listPageSize = 5;
  readonly itemsPageSize = 5;

  readonly receiptForm: FormGroup = this.fb.group({
    purchaseType: ['internal', Validators.required],
    warehouse: ['', Validators.required],
    receiptNumber: [{ value: '', disabled: true }],
    date: [formatJalali(todayJalali()), Validators.required],
    invoiceNumber: [''],
    supplier: ['', Validators.required],
    shippingCost: [0],
  });

  get filteredReceipts(): WarehouseReceipt[] {
    const term = this.searchTerm.trim().toLowerCase();
    if (!term) return this.receipts;
    return this.receipts.filter((receipt) =>
      receipt.receiptNumber.toLowerCase().includes(term) ||
      receipt.warehouse.includes(term) ||
      receipt.supplier.includes(term) ||
      this.purchaseTypeLabel(receipt.purchaseType).includes(term) ||
      (receipt.invoiceNumber ?? '').toLowerCase().includes(term) ||
      receipt.items.some((item) => item.productCode.toLowerCase().includes(term) || item.productName.toLowerCase().includes(term)),
    );
  }

  get listTotalPages(): number {
    return Math.max(1, Math.ceil(this.filteredReceipts.length / this.listPageSize));
  }

  get listPageNumbers(): number[] {
    return Array.from({ length: this.listTotalPages }, (_, index) => index + 1);
  }

  get pagedReceipts(): WarehouseReceipt[] {
    const start = (this.listPage - 1) * this.listPageSize;
    return this.filteredReceipts.slice(start, start + this.listPageSize);
  }

  get listRangeStart(): number {
    return this.filteredReceipts.length === 0 ? 0 : (this.listPage - 1) * this.listPageSize + 1;
  }

  get listRangeEnd(): number {
    return Math.min(this.listPage * this.listPageSize, this.filteredReceipts.length);
  }

  get itemsTotalPages(): number {
    return Math.max(1, Math.ceil(this.currentItems.length / this.itemsPageSize));
  }

  get itemsPageNumbers(): number[] {
    return Array.from({ length: this.itemsTotalPages }, (_, index) => index + 1);
  }

  get pagedItems(): ReceiptItem[] {
    const start = (this.itemsPage - 1) * this.itemsPageSize;
    return this.currentItems.slice(start, start + this.itemsPageSize);
  }

  get itemsRangeStart(): number {
    return this.currentItems.length === 0 ? 0 : (this.itemsPage - 1) * this.itemsPageSize + 1;
  }

  get itemsRangeEnd(): number {
    return Math.min(this.itemsPage * this.itemsPageSize, this.currentItems.length);
  }

  get itemsAmount(): number {
    return this.currentItems.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0), 0);
  }

  get shippingAmount(): number {
    return Number(this.receiptForm.get('shippingCost')?.value || 0);
  }

  get grandTotal(): number {
    return this.itemsAmount + this.shippingAmount;
  }

  purchaseTypeLabel(type: PurchaseType): string {
    return this.purchaseTypes.find((item) => item.value === type)?.label ?? type;
  }

  itemsTotal(receipt: WarehouseReceipt): number {
    const goods = receipt.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
    return goods + Number(receipt.shippingCost || 0);
  }

  onSearchChange(): void {
    this.listPage = 1;
  }

  goToListPage(page: number): void {
    if (page < 1 || page > this.listTotalPages) return;
    this.listPage = page;
  }

  goToItemsPage(page: number): void {
    if (page < 1 || page > this.itemsTotalPages) return;
    this.itemsPage = page;
  }

  rowNumber(index: number): number {
    return (this.listPage - 1) * this.listPageSize + index + 1;
  }

  itemRowNumber(index: number): number {
    return (this.itemsPage - 1) * this.itemsPageSize + index + 1;
  }

  nextReceiptNumber(): string {
    return `RC-1403-${String(this.nextId).padStart(3, '0')}`;
  }

  get filteredInvoices(): PurchaseInvoice[] {
    const term = this.invoiceSearch.trim().toLowerCase();
    if (!term) return this.invoices;
    return this.invoices.filter(
      (invoice) =>
        invoice.number.toLowerCase().includes(term) || invoice.supplier.toLowerCase().includes(term),
    );
  }

  get filteredSuppliers(): string[] {
    const term = this.supplierSearch.trim().toLowerCase();
    return this.documentLookup.searchSuppliers(term);
  }

  invoiceLabel(invoice: PurchaseInvoice): string {
    return `${invoice.number} — ${invoice.supplier}`;
  }

  onInvoiceSearch(): void {
    this.invoiceOpen = true;
    this.supplierOpen = false;
  }

  onSupplierSearch(): void {
    this.supplierOpen = true;
    this.invoiceOpen = false;
  }

  pickInvoice(invoice: PurchaseInvoice | null): void {
    if (!invoice) {
      this.receiptForm.patchValue({ invoiceNumber: '' });
      this.invoiceSearch = '';
      this.invoiceOpen = false;
      return;
    }
    this.receiptForm.patchValue({ invoiceNumber: invoice.number, supplier: invoice.supplier });
    this.invoiceSearch = this.invoiceLabel(invoice);
    this.supplierSearch = invoice.supplier;
    this.invoiceOpen = false;
    this.currentItems = invoice.items.map((item) => ({ ...item }));
    this.itemsPage = 1;
  }

  pickSupplier(supplier: string): void {
    this.receiptForm.patchValue({ supplier });
    this.supplierSearch = supplier;
    this.supplierOpen = false;
  }

  closeLookups(): void {
    this.invoiceOpen = false;
    this.supplierOpen = false;
  }

  onCodeInput(): void {
    if (this.codeTimer) clearTimeout(this.codeTimer);
    const query = this.newItemCode.trim();
    if (!query) {
      this.codeHits = [];
      this.searchingCode = false;
      return;
    }
    this.searchingCode = true;
    this.codeTimer = setTimeout(() => this.searchProductCode(query), 120);
  }

  searchProductCode(query = this.newItemCode.trim()): void {
    if (!query) {
      this.codeHits = [];
      this.searchingCode = false;
      return;
    }
    this.treeService.search(query).subscribe((hits) => {
      const q = query.toLowerCase();
      this.codeHits = hits
        .filter((hit) => hit.item.code.toLowerCase().includes(q) || hit.item.name.toLowerCase().includes(q))
        .slice(0, 10);
      this.searchingCode = false;
    });
  }

  pickProduct(hit: CodingSearchHit): void {
    this.addProduct(hit.item.code, hit.item.name);
  }

  addItem(): void {
    const code = this.newItemCode.trim();
    if (!code) return;
    const exact = this.codeHits.find((hit) => hit.item.code === code);
    if (exact) {
      this.addProduct(exact.item.code, exact.item.name);
      return;
    }
    this.treeService.search(code).subscribe((hits) => {
      const match =
        hits.find((hit) => hit.item.code === code) ??
        hits.find((hit) => hit.item.code.toLowerCase().includes(code.toLowerCase()));
      if (!match) {
        this.notify('کد کالا یافت نشد. از کدهای درختواره کالا استفاده کنید.');
        return;
      }
      this.addProduct(match.item.code, match.item.name);
    });
  }

  private addProduct(code: string, name: string): void {
    if (this.currentItems.some((item) => item.productCode === code)) {
      this.notify('این کالا قبلاً اضافه شده است.');
      this.newItemCode = '';
      this.codeHits = [];
      return;
    }
    this.currentItems.push({ productCode: code, productName: name, quantity: 1, unitPrice: 0 });
    this.newItemCode = '';
    this.codeHits = [];
    this.itemsPage = Math.ceil(this.currentItems.length / this.itemsPageSize);
    this.notify(`کالا ${name} به لیست اضافه شد.`);
  }

  removeItem(indexOnPage: number): void {
    const index = (this.itemsPage - 1) * this.itemsPageSize + indexOnPage;
    this.currentItems.splice(index, 1);
    this.itemsPage = Math.min(this.itemsPage, this.itemsTotalPages);
  }

  openNewReceipt(): void {
    this.resetForm();
    this.receiptForm.patchValue({ receiptNumber: this.nextReceiptNumber(), date: formatJalali(todayJalali()) });
    this.formOpen = true;
  }

  closeForm(): void {
    this.formOpen = false;
    this.resetForm();
  }

  viewReceipt(receipt: WarehouseReceipt): void {
    this.viewingReceipt = receipt;
  }

  closeView(): void {
    this.viewingReceipt = null;
  }

  openBarcodes(receipt: WarehouseReceipt): void {
    this.barcodeReceipt = receipt;
    this.barcodeRows = receipt.items.map((item) => this.toBarcodeRow(item));
    this.buildPrintLabels();
  }

  openBarcodesFromForm(): void {
    if (this.currentItems.length === 0) {
      this.notify('ابتدا حداقل یک کالا به رسید اضافه کنید.');
      return;
    }
    const formValue = this.receiptForm.getRawValue();
    this.openBarcodes({
      id: this.currentReceipt?.id ?? 0,
      receiptNumber: String(formValue.receiptNumber || this.nextReceiptNumber()).trim(),
      purchaseType: formValue.purchaseType,
      warehouse: formValue.warehouse || '—',
      date: formValue.date,
      invoiceNumber: formValue.invoiceNumber?.trim() || null,
      supplier: formValue.supplier || '—',
      shippingCost: Number(formValue.shippingCost || 0),
      items: this.currentItems.map((item) => ({
        ...item,
        quantity: Number(item.quantity) || 1,
        unitPrice: Number(item.unitPrice) || 0,
      })),
    });
  }

  onCopiesChange(): void {
    for (const row of this.barcodeRows) {
      row.copies = Math.max(1, Math.min(9999, Math.floor(Number(row.copies) || 1)));
    }
    this.buildPrintLabels();
  }

  printBarcodes(): void {
    if (this.printLabels.length === 0) {
      this.notify('برچسبی برای چاپ وجود ندارد.');
      return;
    }
    window.print();
  }

  closeBarcodes(): void {
    this.barcodeReceipt = null;
    this.barcodeRows = [];
    this.printLabels = [];
    this.printLabelCount = 0;
    this.printTruncated = false;
  }

  private toBarcodeRow(item: ReceiptItem): BarcodeRow {
    const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
    const barcode = uniqueItemBarcode(item.productCode, 1);
    const bars = code39Bars(barcode);
    return {
      name: item.productName,
      productCode: item.productCode,
      barcode,
      bars,
      width: barcodeWidth(bars),
      quantity,
      copies: quantity,
    };
  }

  private buildPrintLabels(): void {
    const labels: BarcodeLabel[] = [];
    let total = 0;
    for (const row of this.barcodeRows) {
      const copies = Math.max(1, Math.floor(Number(row.copies) || 1));
      total += copies;
      for (let serial = 1; serial <= copies && labels.length < this.maxPrintLabels; serial++) {
        const barcode = uniqueItemBarcode(row.productCode, serial);
        const bars = code39Bars(barcode);
        labels.push({
          name: row.name,
          productCode: row.productCode,
          barcode,
          bars,
          width: barcodeWidth(bars),
          serial,
        });
      }
    }
    this.printLabels = labels;
    this.printLabelCount = total;
    this.printTruncated = total > this.maxPrintLabels;
  }

  editReceipt(receipt: WarehouseReceipt): void {
    this.currentReceipt = receipt;
    this.receiptForm.patchValue({
      purchaseType: receipt.purchaseType,
      warehouse: receipt.warehouse,
      receiptNumber: receipt.receiptNumber,
      date: receipt.date,
      invoiceNumber: receipt.invoiceNumber ?? '',
      supplier: receipt.supplier,
      shippingCost: receipt.shippingCost,
    });
    this.currentItems = receipt.items.map((item) => ({ ...item }));
    this.itemsPage = 1;
    const invoice = this.invoices.find((item) => item.number === receipt.invoiceNumber);
    this.invoiceSearch = invoice ? this.invoiceLabel(invoice) : receipt.invoiceNumber ?? '';
    this.supplierSearch = receipt.supplier;
    this.invoiceOpen = false;
    this.supplierOpen = false;
    this.formOpen = true;
  }

  saveReceipt(): void {
    const invalidItem = this.currentItems.some(
      (item) => !item.quantity || Number(item.quantity) < 1 || Number(item.unitPrice) < 0,
    );
    if (this.receiptForm.invalid || this.currentItems.length === 0 || invalidItem) {
      this.notify('نوع خرید، انبار، تاریخ، تامین‌کننده، حداقل یک کالا با تعداد و قیمت را وارد کنید.');
      this.receiptForm.markAllAsTouched();
      return;
    }

    const formValue = this.receiptForm.getRawValue();
    const payload: Omit<WarehouseReceipt, 'id'> = {
      receiptNumber: formValue.receiptNumber.trim(),
      purchaseType: formValue.purchaseType,
      warehouse: formValue.warehouse,
      date: formValue.date,
      invoiceNumber: formValue.invoiceNumber?.trim() || null,
      supplier: formValue.supplier,
      shippingCost: Number(formValue.shippingCost || 0),
      items: this.currentItems.map((item) => ({
        ...item,
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice),
      })),
    };

    if (this.currentReceipt) {
      const previousNumber = this.currentReceipt.receiptNumber;
      const target = this.receipts.find((item) => item.id === this.currentReceipt?.id);
      if (target) Object.assign(target, payload);
      this.documentLookup.removeReceipt(previousNumber);
      this.documentLookup.registerReceipt(payload.receiptNumber, payload.items, payload.supplier);
      this.notify('رسید انبار به‌روزرسانی شد.');
    } else {
      this.receipts = [{ id: this.nextId++, ...payload }, ...this.receipts];
      this.documentLookup.registerReceipt(payload.receiptNumber, payload.items, payload.supplier);
      this.listPage = 1;
      this.notify('رسید انبار ثبت شد.');
    }

    this.closeForm();
  }

  deleteReceipt(id: number): void {
    if (!confirm('آیا از حذف این رسید مطمئن هستید؟')) return;
    const removed = this.receipts.find((receipt) => receipt.id === id);
    this.receipts = this.receipts.filter((receipt) => receipt.id !== id);
    if (removed) this.documentLookup.removeReceipt(removed.receiptNumber);
    this.listPage = Math.min(this.listPage, this.listTotalPages);
    if (this.currentReceipt?.id === id) this.closeForm();
    this.notify('رسید حذف شد.');
  }

  resetForm(): void {
    this.currentReceipt = null;
    this.currentItems = [];
    this.newItemCode = '';
    this.codeHits = [];
    this.searchingCode = false;
    this.invoiceSearch = '';
    this.supplierSearch = '';
    this.invoiceOpen = false;
    this.supplierOpen = false;
    this.itemsPage = 1;
    this.receiptForm.reset({
      purchaseType: 'internal',
      warehouse: '',
      receiptNumber: '',
      date: formatJalali(todayJalali()),
      invoiceNumber: '',
      supplier: '',
      shippingCost: 0,
    });
  }

  private notify(message: string): void {
    this.toast = message;
    setTimeout(() => (this.toast = null), 3500);
  }
}