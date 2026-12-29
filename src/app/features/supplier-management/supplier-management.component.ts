import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Supplier, SupplierManagementService, SupplierStatus } from '../../core/services/supplier-management.service';

@Component({
  selector: 'app-supplier-management',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './supplier-management.component.html',
  styleUrl: './supplier-management.component.scss',
})
export class SupplierManagementComponent {
  private readonly fb = inject(FormBuilder);
  private readonly supplierService = inject(SupplierManagementService);

  suppliers: Supplier[] = this.supplierService.getAll();
  searchTerm = '';
  statusFilter: 'all' | SupplierStatus = 'all';
  formOpen = false;
  currentSupplier: Supplier | null = null;
  toast: string | null = null;
  listPage = 1;
  readonly pageSize = 8;

  readonly supplierForm = this.fb.group({
    code: [{ value: '', disabled: true }],
    name: ['', [Validators.required, Validators.maxLength(150)]],
    type: ['company' as 'company' | 'individual', Validators.required],
    nationalId: ['', [Validators.maxLength(20)]],
    economicCode: ['', [Validators.maxLength(20)]],
    contactPerson: ['', Validators.maxLength(100)],
    phone: ['', Validators.maxLength(30)],
    mobile: ['', Validators.maxLength(30)],
    email: ['', [Validators.email, Validators.maxLength(150)]],
    address: ['', Validators.maxLength(500)],
    paymentTermDays: [0, [Validators.required, Validators.min(0), Validators.max(365)]],
    notes: ['', Validators.maxLength(1000)],
  });

  get filteredSuppliers(): Supplier[] {
    const term = this.searchTerm.trim().toLocaleLowerCase();
    return this.suppliers.filter((supplier) => {
      const matchesStatus = this.statusFilter === 'all' || supplier.status === this.statusFilter;
      const matchesTerm = !term || [
        supplier.code, supplier.name, supplier.nationalId, supplier.economicCode,
        supplier.contactPerson, supplier.phone, supplier.mobile, supplier.email,
      ].some((value) => String(value ?? '').toLocaleLowerCase().includes(term));
      return matchesStatus && matchesTerm;
    });
  }

  get totalPages(): number { return Math.max(1, Math.ceil(this.filteredSuppliers.length / this.pageSize)); }
  get pageNumbers(): number[] { return Array.from({ length: this.totalPages }, (_, index) => index + 1); }
  get pagedSuppliers(): Supplier[] { const start = (this.listPage - 1) * this.pageSize; return this.filteredSuppliers.slice(start, start + this.pageSize); }
  get listRangeEnd(): number { return Math.min(this.listPage * this.pageSize, this.filteredSuppliers.length); }
  onFilterChange(): void { this.listPage = 1; }
  goToPage(page: number): void { if (page >= 1 && page <= this.totalPages) this.listPage = page; }

  get activeCount(): number { return this.suppliers.filter((item) => item.status === 'active').length; }
  get inactiveCount(): number { return this.suppliers.length - this.activeCount; }

  openNewSupplier(): void {
    this.currentSupplier = null;
    this.supplierForm.reset({
      code: this.supplierService.nextCode(), name: '', type: 'company', nationalId: '',
      economicCode: '', contactPerson: '', phone: '', mobile: '', email: '',
      address: '', paymentTermDays: 0, notes: '',
    });
    this.formOpen = true;
  }

  editSupplier(supplier: Supplier): void {
    this.currentSupplier = supplier;
    this.supplierForm.reset({
      code: supplier.code, name: supplier.name, type: supplier.type,
      nationalId: supplier.nationalId, economicCode: supplier.economicCode,
      contactPerson: supplier.contactPerson, phone: supplier.phone,
      mobile: supplier.mobile, email: supplier.email, address: supplier.address,
      paymentTermDays: supplier.paymentTermDays, notes: supplier.notes,
    });
    this.formOpen = true;
  }

  saveSupplier(): void {
    if (this.supplierForm.invalid) {
      this.supplierForm.markAllAsTouched();
      this.notify('لطفاً نام تأمین‌کننده و مقادیر معتبر فیلدها را وارد کنید.');
      return;
    }
    const value = this.supplierForm.getRawValue();
    const supplier: Supplier = {
      id: this.currentSupplier?.id ?? this.supplierService.nextId(),
      code: String(value.code ?? ''),
      name: String(value.name ?? '').trim(),
      type: value.type ?? 'company',
      nationalId: String(value.nationalId ?? '').trim(),
      economicCode: String(value.economicCode ?? '').trim(),
      contactPerson: String(value.contactPerson ?? '').trim(),
      phone: String(value.phone ?? '').trim(),
      mobile: String(value.mobile ?? '').trim(),
      email: String(value.email ?? '').trim(),
      address: String(value.address ?? '').trim(),
      paymentTermDays: Number(value.paymentTermDays ?? 0),
      status: this.currentSupplier?.status ?? 'active',
      notes: String(value.notes ?? '').trim(),
    };
    try {
      this.supplierService.save(supplier);
      this.suppliers = this.supplierService.getAll();
      this.listPage = 1;
      this.notify(this.currentSupplier ? 'اطلاعات تأمین‌کننده به‌روزرسانی شد.' : 'تأمین‌کننده جدید ثبت شد.');
      this.closeForm();
    } catch (error) {
      this.notify(error instanceof Error ? error.message : 'ثبت اطلاعات انجام نشد.');
    }
  }

  toggleStatus(supplier: Supplier): void {
    const nextStatus: SupplierStatus = supplier.status === 'active' ? 'inactive' : 'active';
    this.supplierService.setStatus(supplier.id, nextStatus);
    this.suppliers = this.supplierService.getAll();
    this.listPage = Math.min(this.listPage, this.totalPages);
    this.notify(nextStatus === 'active' ? 'تأمین‌کننده فعال شد.' : 'تأمین‌کننده غیرفعال شد.');
  }

  closeForm(): void {
    this.formOpen = false;
    this.currentSupplier = null;
    this.supplierForm.reset();
  }

  private notify(message: string): void {
    this.toast = message;
    setTimeout(() => this.toast = null, 3500);
  }
}
