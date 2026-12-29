import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MeasurementUnit } from '../../core/models/coding.models';
import { MeasurementUnitMockService } from '../../core/services/measurement-unit.mock.service';

@Component({
  selector: 'app-measurement-units',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule],
  templateUrl: './measurement-units.component.html',
  styleUrl: './measurement-units.component.scss',
})
export class MeasurementUnitsComponent implements OnInit {
  private readonly service = inject(MeasurementUnitMockService);
  private readonly fb = inject(FormBuilder);

  units: MeasurementUnit[] = [];
  loading = true;
  saving = false;
  toast: string | null = null;
  editorOpen = false;
  editing: MeasurementUnit | null = null;
  pendingDelete: MeasurementUnit | null = null;
  searchTerm = '';
  listPage = 1;
  readonly pageSize = 8;

  get filteredUnits(): MeasurementUnit[] {
    const term = this.searchTerm.trim().toLocaleLowerCase();
    return this.units.filter((unit) => !term || unit.code.toLocaleLowerCase().includes(term) || unit.name.toLocaleLowerCase().includes(term));
  }
  get totalPages(): number { return Math.max(1, Math.ceil(this.filteredUnits.length / this.pageSize)); }
  get pageNumbers(): number[] { return Array.from({ length: this.totalPages }, (_, index) => index + 1); }
  get pagedUnits(): MeasurementUnit[] { const start = (this.listPage - 1) * this.pageSize; return this.filteredUnits.slice(start, start + this.pageSize); }
  get listRangeEnd(): number { return Math.min(this.listPage * this.pageSize, this.filteredUnits.length); }
  onSearchChange(): void { this.listPage = 1; }
  goToPage(page: number): void { if (page >= 1 && page <= this.totalPages) this.listPage = page; }

  readonly form = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.maxLength(32)]],
    name: ['', [Validators.required, Validators.maxLength(128)]],
  });

  ngOnInit(): void {
    this.reload();
  }

  openCreate(): void {
    this.editing = null;
    this.form.reset({ code: '', name: '' });
    this.form.controls.code.enable();
    this.editorOpen = true;
  }

  openEdit(unit: MeasurementUnit): void {
    this.editing = unit;
    this.form.reset({ code: unit.code, name: unit.name });
    this.form.controls.code.disable();
    this.editorOpen = true;
  }

  save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving) return;
    this.saving = true;
    const raw = this.form.getRawValue();
    const request = this.editing
      ? this.service.update(this.editing.code, { name: raw.name })
      : this.service.create({ code: raw.code, name: raw.name });

    request.subscribe({
      next: () => {
        this.saving = false;
        this.editorOpen = false;
        this.notify(this.editing ? 'واحد به‌روزرسانی شد.' : 'واحد جدید ثبت شد.');
        this.reload();
      },
      error: (err: Error) => {
        this.saving = false;
        this.form.setErrors({ server: err.message });
      },
    });
  }

  confirmDelete(): void {
    if (!this.pendingDelete) return;
    this.saving = true;
    this.service.delete(this.pendingDelete.code).subscribe({
      next: () => {
        this.saving = false;
        this.pendingDelete = null;
        this.notify('واحد حذف شد.');
        this.reload();
      },
      error: (err: Error) => {
        this.saving = false;
        this.pendingDelete = null;
        this.notify(err.message);
      },
    });
  }

  private reload(): void {
    this.loading = true;
    this.service.getAll().subscribe((units) => {
      this.units = units;
      this.listPage = Math.min(this.listPage, this.totalPages);
      this.loading = false;
    });
  }

  private notify(message: string): void {
    this.toast = message;
    setTimeout(() => (this.toast = null), 2400);
  }
}
