import { Component, DestroyRef, EventEmitter, Input, OnChanges, OnInit, Output, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { AsyncPipe } from '@angular/common';
import {
  Attribute,
  CodingItem,
  CodingLevel,
  LEVEL_LABELS,
  Sequence,
  hasAmountFields,
} from '../../../core/models/coding.models';
import { ProductTreeMockService } from '../../../core/services/product-tree.mock.service';
import { MeasurementUnitMockService } from '../../../core/services/measurement-unit.mock.service';

/** Exact-length pattern validator (e.g. 2 chars for segment/group/commodity). */
function exactLength(length: number): ReturnType<typeof Validators.pattern> {
  return Validators.pattern(new RegExp(`^[0-9]{${length}}$`));
}

/** Code length per level: segment/group/commodity => 2, attribute/sequence => 3. */
export function codeValidatorsForLevel(level: CodingLevel) {
  const len = level === 'attribute' || level === 'sequence' ? 3 : 2;
  return [Validators.required, exactLength(len)];
}

function amountRangeValidator(group: AbstractControl): ValidationErrors | null {
  const min = group.get('minAmount')?.value;
  const max = group.get('maxAmount')?.value;
  const initial = group.get('initialAmount')?.value;
  if (min == null || max == null || initial == null) return null;
  if (Number(min) > Number(max)) return { minGreaterThanMax: true };
  if (Number(initial) < Number(min) || Number(initial) > Number(max)) return { initialOutOfRange: true };
  return null;
}

@Component({
  selector: 'app-item-form',
  standalone: true,
  imports: [ReactiveFormsModule, AsyncPipe],
  templateUrl: './item-form.component.html',
  styleUrl: './item-form.component.scss',
})
export class ItemFormComponent implements OnInit, OnChanges {
  private readonly fb = inject(FormBuilder);
  private readonly treeService = inject(ProductTreeMockService);
  private readonly destroyRef = inject(DestroyRef);
  readonly unitService = inject(MeasurementUnitMockService);

  @Input({ required: true }) level!: CodingLevel;
  @Input() parentCode: string | null = null;
  @Input() item: CodingItem | null = null;
  @Input() saving = false;

  @Output() saved = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  readonly units$ = this.unitService.getAll();

  readonly form = this.fb.nonNullable.group(
    {
      name: ['', [Validators.required, Validators.maxLength(255)]],
      code: ['', codeValidatorsForLevel(this.level)],
      autoCode: [true],
      minAmount: [null as number | null],
      maxAmount: [null as number | null],
      initialAmount: [null as number | null],
      measurementUnitCode: [''],
    },
    { validators: amountRangeValidator },
  );

  get isEdit(): boolean {
    return !!this.item;
  }

  /** Max code length for the current level (2 or 3) — used by the template. */
  get codeLength(): number {
    return this.level === 'attribute' || this.level === 'sequence' ? 3 : 2;
  }

  get title(): string {
    const label = LEVEL_LABELS[this.level];
    return this.isEdit ? `ویرایش ${label}` : `افزودن ${label}`;
  }

  get needsAmounts(): boolean {
    return hasAmountFields(this.level);
  }

  ngOnInit(): void {
    this.form.controls.code.addValidators(codeValidatorsForLevel(this.level));
    this.form.controls.code.updateValueAndValidity({ emitEvent: false });

    this.form.controls.autoCode.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((enabled) => {
      if (this.item) return;
      if (enabled) {
        this.form.controls.code.setValue(this.treeService.generateCode(this.level, this.parentCode));
        this.form.controls.code.disable({ emitEvent: false });
      } else {
        this.form.controls.code.enable({ emitEvent: false });
      }
    });
  }

  ngOnChanges(): void {
    this.patchForm();
  }

  /** Keep only digits (Latin or Persian) and cap to the exact code length. */
  onCodeInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/[^\d۰-۹]/g, '').slice(0, this.codeLength);
    if (digits !== input.value) {
      this.form.controls.code.setValue(digits);
    }
  }

  submit(): void {
    this.applyAmountValidators();
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving) return;

    const raw = this.form.getRawValue();
    const payload = {
      name: raw.name,
      code: raw.code,
      minAmount: raw.minAmount,
      maxAmount: raw.maxAmount,
      initialAmount: raw.initialAmount,
      measurementUnitCode: raw.measurementUnitCode,
    };

    const request = this.isEdit
      ? this.treeService.update(this.level, this.item!.code, payload)
      : this.treeService.create(this.level, this.parentCode, payload);

    request.subscribe({
      next: () => this.saved.emit(),
      error: (err: Error) => this.form.setErrors({ server: err.message }),
    });
  }

  private patchForm(): void {
    const auto = !this.item;
    const code = this.item?.code ?? this.treeService.generateCode(this.level, this.parentCode);
    const amounts = this.item && this.needsAmounts ? (this.item as Attribute | Sequence) : null;

    this.form.reset({
      name: this.item?.name ?? '',
      code,
      autoCode: auto,
      minAmount: amounts?.minAmount ?? null,
      maxAmount: amounts?.maxAmount ?? null,
      initialAmount: amounts?.initialAmount ?? null,
      measurementUnitCode: amounts?.measurementUnitCode ?? '',
    });

    if (this.item || this.form.controls.autoCode.value) {
      this.form.controls.code.disable({ emitEvent: false });
    } else {
      this.form.controls.code.enable({ emitEvent: false });
    }

    this.applyAmountValidators();
  }

  private applyAmountValidators(): void {
    const amountCtrls = [
      this.form.controls.minAmount,
      this.form.controls.maxAmount,
      this.form.controls.initialAmount,
      this.form.controls.measurementUnitCode,
    ];
    if (this.needsAmounts) {
      amountCtrls.forEach((c) => c.setValidators([Validators.required]));
    } else {
      amountCtrls.forEach((c) => c.clearValidators());
    }
    amountCtrls.forEach((c) => c.updateValueAndValidity({ emitEvent: false }));
  }
}
