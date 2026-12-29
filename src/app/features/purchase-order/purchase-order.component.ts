import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { CodingSearchHit } from '../../core/models/coding.models';
import { ProductTreeMockService } from '../../core/services/product-tree.mock.service';
import { DocumentLookupService } from '../../core/services/document-lookup.service';

interface PurchaseItem {
  productCode: string;
  productName: string;
  quantity: number;
  requiredDate: string;
}

interface PurchaseOrder {
  id: number;
  orderNumber: string;
  orderDate: string;
  status: 'pending' | 'confirmed';
  items: PurchaseItem[];
}

@Component({
  selector: 'app-purchase-order',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule],
  templateUrl: './purchase-order.component.html',
  styleUrl: './purchase-order.component.scss',
})
export class PurchaseOrderComponent {
  private readonly fb = inject(FormBuilder);
  private readonly treeService = inject(ProductTreeMockService);
  private readonly documentLookup = inject(DocumentLookupService);
  private codeTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.orders.forEach((order) => {
      if (!this.documentLookup.hasOrder(order.orderNumber)) this.documentLookup.registerOrder(order.orderNumber, order.items);
    });
  }

  orders: PurchaseOrder[] = [
    {
      id: 1,
      orderNumber: 'PO-1403-001',
      orderDate: '1403/09/20',
      status: 'confirmed',
      items: [
        { productCode: '0101010101', productName: 'بچ ۱۴۰۳-۰۱', quantity: 5000, requiredDate: '1403/10/05' },
      ],
    },
    {
      id: 2,
      orderNumber: 'PO-1403-002',
      orderDate: '1403/09/22',
      status: 'pending',
      items: [
        { productCode: '02010101', productName: 'فیلتر اصلی', quantity: 50, requiredDate: '1403/09/30' },
        { productCode: '03010101', productName: 'گرانروی ۱۰W-40', quantity: 100, requiredDate: '1403/10/01' },
      ],
    },
  ];

  currentOrder: PurchaseOrder | null = null;
  viewingOrder: PurchaseOrder | null = null;
  currentItems: PurchaseItem[] = [];
  newItemCode = '';
  toast: string | null = null;
  nextId = 3;
  searchTerm = '';
  formOpen = false;
  codeHits: CodingSearchHit[] = [];
  searchingCode = false;
  listPage = 1;
  readonly pageSize = 8;

  readonly orderForm: FormGroup = this.fb.group({
    orderNumber: ['', [Validators.required, Validators.pattern('^[A-Za-z0-9-]+$')]],
    orderDate: ['1403/09/25', Validators.required],
  });

  get filteredOrders(): PurchaseOrder[] {
    const term = this.searchTerm.trim().toLowerCase();
    if (!term) return this.orders;
    return this.orders.filter((order) =>
      order.orderNumber.toLowerCase().includes(term) ||
      order.orderDate.includes(term) ||
      order.status.includes(term) ||
      order.items.some(
        (item) =>
          item.productCode.toLowerCase().includes(term) ||
          item.productName.toLowerCase().includes(term),
      ),
    );
  }

  get totalPages(): number { return Math.max(1, Math.ceil(this.filteredOrders.length / this.pageSize)); }
  get pageNumbers(): number[] { return Array.from({ length: this.totalPages }, (_, index) => index + 1); }
  get pagedOrders(): PurchaseOrder[] { const start = (this.listPage - 1) * this.pageSize; return this.filteredOrders.slice(start, start + this.pageSize); }
  get listRangeEnd(): number { return Math.min(this.listPage * this.pageSize, this.filteredOrders.length); }
  onSearchChange(): void { this.listPage = 1; }
  goToPage(page: number): void { if (page >= 1 && page <= this.totalPages) this.listPage = page; }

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
        .filter((hit) => hit.item.code.toLowerCase().includes(q))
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
      const match = hits.find((hit) => hit.item.code === code) ?? hits.find((hit) => hit.item.code.toLowerCase().includes(code.toLowerCase()));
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
    this.currentItems.push({
      productCode: code,
      productName: name,
      quantity: 10,
      requiredDate: '1403/10/15',
    });
    this.newItemCode = '';
    this.codeHits = [];
    this.notify(`کالا ${name} به لیست اضافه شد.`);
  }

  removeItem(index: number): void {
    this.currentItems.splice(index, 1);
  }

  registerOrder(): void {
    if (this.orderForm.invalid || this.currentItems.length === 0) {
      this.notify('لطفاً شماره سفارش، تاریخ و حداقل یک کالا وارد کنید.');
      this.orderForm.markAllAsTouched();
      return;
    }

    const formValue = this.orderForm.getRawValue();

    if (this.currentOrder) {
      const previousNumber = this.currentOrder.orderNumber;
      const target = this.orders.find((order) => order.id === this.currentOrder?.id);
      if (target) {
        target.orderNumber = formValue.orderNumber;
        target.orderDate = formValue.orderDate;
        target.items = this.currentItems.map((item) => ({ ...item }));
      }
      this.documentLookup.removeOrder(previousNumber);
      this.documentLookup.registerOrder(formValue.orderNumber, target?.items ?? this.currentItems);
      this.notify('سفارش با موفقیت به‌روزرسانی شد.');
    } else {
      const newOrder: PurchaseOrder = {
        id: this.nextId++,
        orderNumber: formValue.orderNumber,
        orderDate: formValue.orderDate,
        status: 'pending',
        items: this.currentItems.map((item) => ({ ...item })),
      };
      this.orders = [newOrder, ...this.orders];
      this.listPage = 1;
      this.documentLookup.registerOrder(newOrder.orderNumber, newOrder.items);
      this.notify(`سفارش ${newOrder.orderNumber} ثبت شد و در لیست درخواست‌های کالا نمایش داده می‌شود.`);
    }

    this.closeForm();
  }

  openNewOrder(): void {
    this.resetForm();
    this.formOpen = true;
  }

  closeForm(): void {
    this.formOpen = false;
    this.resetForm();
  }

  viewOrder(order: PurchaseOrder): void {
    this.viewingOrder = order;
  }

  closeView(): void {
    this.viewingOrder = null;
  }

  totalQuantity(items: PurchaseItem[]): number {
    return items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  }

  editOrder(order: PurchaseOrder): void {
    if (order.status === 'confirmed') {
      this.notify('سفارش‌های تأیید شده قابل ویرایش نیستند.');
      return;
    }
    this.currentOrder = order;
    this.orderForm.patchValue({
      orderNumber: order.orderNumber,
      orderDate: order.orderDate,
    });
    this.currentItems = order.items.map((item) => ({ ...item }));
    this.formOpen = true;
  }

  confirmOrder(order: PurchaseOrder): void {
    const target = this.orders.find((item) => item.id === order.id);
    if (target) target.status = 'confirmed';
    if (this.currentOrder?.id === order.id) this.closeForm();
    this.notify(`سفارش ${order.orderNumber} تأیید شد.`);
  }

  deleteOrder(id: number): void {
    if (!confirm('آیا از حذف این سفارش مطمئن هستید؟')) return;
    const removed = this.orders.find((order) => order.id === id);
    this.orders = this.orders.filter((order) => order.id !== id);
    this.listPage = Math.min(this.listPage, this.totalPages);
    if (removed) this.documentLookup.removeOrder(removed.orderNumber);
    if (this.currentOrder?.id === id) this.closeForm();
    this.notify('سفارش حذف شد.');
  }

  resetForm(): void {
    this.currentOrder = null;
    this.currentItems = [];
    this.newItemCode = '';
    this.codeHits = [];
    this.searchingCode = false;
    this.orderForm.reset({
      orderNumber: '',
      orderDate: '1403/09/25',
    });
  }

  private notify(message: string): void {
    this.toast = message;
    setTimeout(() => (this.toast = null), 3500);
  }
}
