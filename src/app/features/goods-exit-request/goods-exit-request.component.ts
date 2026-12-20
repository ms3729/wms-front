import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { CodingSearchHit } from '../../core/models/coding.models';
import { ProductTreeMockService } from '../../core/services/product-tree.mock.service';

interface ExitItem {
  productCode: string;
  productName: string;
  quantity: number;
}

interface GoodsExitRequest {
  id: number;
  requester: string;
  deliverer: string;
  approver: string;
  items: ExitItem[];
}

@Component({
  selector: 'app-goods-exit-request',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule],
  templateUrl: './goods-exit-request.component.html',
  styleUrl: './goods-exit-request.component.scss',
})
export class GoodsExitRequestComponent {
  private readonly fb = inject(FormBuilder);
  private readonly treeService = inject(ProductTreeMockService);
  private codeTimer: ReturnType<typeof setTimeout> | null = null;

  requests: GoodsExitRequest[] = [
    { id: 1, requester: 'علی رضایی', deliverer: 'محمد احمدی', approver: 'حسین کریمی', items: [{ productCode: '0101010101', productName: 'بچ ۱۴۰۳-۰۱', quantity: 25 }] },
    { id: 2, requester: 'زهرا موسوی', deliverer: 'رضا نوری', approver: 'سعید محمدی', items: [{ productCode: '02010101', productName: 'فیلتر اصلی', quantity: 8 }, { productCode: '03010101', productName: 'گرانروی ۱۰W-40', quantity: 12 }] },
    { id: 3, requester: 'حسین کریمی', deliverer: 'نادر صالحی', approver: 'علی رضایی', items: [{ productCode: '02010101', productName: 'فیلتر اصلی', quantity: 4 }] },
    { id: 4, requester: 'مریم کاظمی', deliverer: 'کامران یوسفی', approver: 'زهرا موسوی', items: [{ productCode: '03010101', productName: 'گرانروی ۱۰W-40', quantity: 6 }] },
    { id: 5, requester: 'امیر حسینی', deliverer: 'جواد مرادی', approver: 'سعید محمدی', items: [{ productCode: '0101010101', productName: 'بچ ۱۴۰۳-۰۱', quantity: 40 }, { productCode: '02010101', productName: 'فیلتر اصلی', quantity: 15 }] },
    { id: 6, requester: 'لیلا احمدی', deliverer: 'مهدی شریفی', approver: 'حسین کریمی', items: [{ productCode: '02010101', productName: 'فیلتر اصلی', quantity: 20 }] },
    { id: 7, requester: 'پارسا نوری', deliverer: 'بهرام کاظمی', approver: 'علی رضایی', items: [{ productCode: '03010101', productName: 'گرانروی ۱۰W-40', quantity: 18 }] },
    { id: 8, requester: 'سارا فتحی', deliverer: 'رضا نوری', approver: 'مریم کاظمی', items: [{ productCode: '0101010101', productName: 'بچ ۱۴۰۳-۰۱', quantity: 10 }] },
  ];

  currentRequest: GoodsExitRequest | null = null;
  viewingRequest: GoodsExitRequest | null = null;
  currentItems: ExitItem[] = [];
  newItemCode = '';
  toast: string | null = null;
  nextId = 9;
  searchTerm = '';
  formOpen = false;
  codeHits: CodingSearchHit[] = [];
  searchingCode = false;
  listPage = 1;
  itemsPage = 1;
  readonly listPageSize = 5;
  readonly itemsPageSize = 5;

  readonly requestForm: FormGroup = this.fb.group({
    requester: ['', Validators.required],
    deliverer: ['', Validators.required],
    approver: ['', Validators.required],
  });

  get filteredRequests(): GoodsExitRequest[] {
    const term = this.searchTerm.trim().toLowerCase();
    if (!term) return this.requests;
    return this.requests.filter((request) =>
      request.requester.toLowerCase().includes(term) ||
      request.deliverer.toLowerCase().includes(term) ||
      request.approver.toLowerCase().includes(term) ||
      request.items.some(
        (item) =>
          item.productCode.toLowerCase().includes(term) ||
          item.productName.toLowerCase().includes(term),
      ),
    );
  }

  get listTotalPages(): number {
    return Math.max(1, Math.ceil(this.filteredRequests.length / this.listPageSize));
  }

  get listPageNumbers(): number[] {
    return Array.from({ length: this.listTotalPages }, (_, index) => index + 1);
  }

  get pagedRequests(): GoodsExitRequest[] {
    const start = (this.listPage - 1) * this.listPageSize;
    return this.filteredRequests.slice(start, start + this.listPageSize);
  }

  get listRangeStart(): number {
    return this.filteredRequests.length === 0 ? 0 : (this.listPage - 1) * this.listPageSize + 1;
  }

  get listRangeEnd(): number {
    return Math.min(this.listPage * this.listPageSize, this.filteredRequests.length);
  }

  get itemsTotalPages(): number {
    return Math.max(1, Math.ceil(this.currentItems.length / this.itemsPageSize));
  }

  get itemsPageNumbers(): number[] {
    return Array.from({ length: this.itemsTotalPages }, (_, index) => index + 1);
  }

  get pagedItems(): ExitItem[] {
    const start = (this.itemsPage - 1) * this.itemsPageSize;
    return this.currentItems.slice(start, start + this.itemsPageSize);
  }

  get itemsRangeStart(): number {
    return this.currentItems.length === 0 ? 0 : (this.itemsPage - 1) * this.itemsPageSize + 1;
  }

  get itemsRangeEnd(): number {
    return Math.min(this.itemsPage * this.itemsPageSize, this.currentItems.length);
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
    this.currentItems.push({ productCode: code, productName: name, quantity: 1 });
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

  openNewRequest(): void {
    this.resetForm();
    this.formOpen = true;
  }

  closeForm(): void {
    this.formOpen = false;
    this.resetForm();
  }

  viewRequest(request: GoodsExitRequest): void {
    this.viewingRequest = request;
  }

  closeView(): void {
    this.viewingRequest = null;
  }

  requestNumber(request: GoodsExitRequest): string {
    return `EX-${String(request.id).padStart(3, '0')}`;
  }

  totalQuantity(items: ExitItem[]): number {
    return items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  }

  editRequest(request: GoodsExitRequest): void {
    this.currentRequest = request;
    this.requestForm.patchValue({
      requester: request.requester,
      deliverer: request.deliverer,
      approver: request.approver,
    });
    this.currentItems = request.items.map((item) => ({ ...item }));
    this.itemsPage = 1;
    this.formOpen = true;
  }

  saveRequest(): void {
    const invalidQuantity = this.currentItems.some((item) => !item.quantity || Number(item.quantity) < 1);
    if (this.requestForm.invalid || this.currentItems.length === 0 || invalidQuantity) {
      this.notify('لطفاً مسئولان درخواست، حداقل یک کالا و تعداد معتبر را وارد کنید.');
      this.requestForm.markAllAsTouched();
      return;
    }

    const formValue = this.requestForm.getRawValue();
    const payload: Omit<GoodsExitRequest, 'id'> = {
      requester: formValue.requester.trim(),
      deliverer: formValue.deliverer.trim(),
      approver: formValue.approver.trim(),
      items: this.currentItems.map((item) => ({ ...item })),
    };

    if (this.currentRequest) {
      const target = this.requests.find((item) => item.id === this.currentRequest?.id);
      if (target) Object.assign(target, payload);
      this.notify('درخواست خروج کالا به‌روزرسانی شد.');
    } else {
      this.requests = [{ id: this.nextId++, ...payload }, ...this.requests];
      this.listPage = 1;
      this.notify('درخواست خروج کالا ثبت شد.');
    }

    this.closeForm();
  }

  deleteRequest(id: number): void {
    if (!confirm('آیا از حذف این درخواست مطمئن هستید؟')) return;
    this.requests = this.requests.filter((request) => request.id !== id);
    this.listPage = Math.min(this.listPage, this.listTotalPages);
    if (this.currentRequest?.id === id) this.closeForm();
    this.notify('درخواست حذف شد.');
  }

  resetForm(): void {
    this.currentRequest = null;
    this.currentItems = [];
    this.newItemCode = '';
    this.codeHits = [];
    this.searchingCode = false;
    this.itemsPage = 1;
    this.requestForm.reset({
      requester: '',
      deliverer: '',
      approver: '',
    });
  }

  private notify(message: string): void {
    this.toast = message;
    setTimeout(() => (this.toast = null), 3500);
  }
}
