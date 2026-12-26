import { CommonModule, DecimalPipe } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';

type KardexMovementType = 'opening' | 'receipt' | 'issue' | 'return' | 'transfer-in' | 'transfer-out' | 'adjustment';

interface KardexProduct {
  code: string;
  name: string;
  unit: string;
}

interface KardexMovement {
  id: number;
  date: string;
  documentNumber: string;
  documentType: KardexMovementType;
  warehouse: string;
  productCode: string;
  productName: string;
  description: string;
  quantityIn: number;
  quantityOut: number;
  unitCost: number;
}

interface KardexRow extends KardexMovement {
  balance: number;
  incomingValue: number;
  outgoingValue: number;
  balanceValue: number;
}

@Component({
  selector: 'app-warehouse-kardex',
  standalone: true,
  imports: [CommonModule, FormsModule, DecimalPipe],
  templateUrl: './warehouse-kardex.component.html',
  styleUrl: './warehouse-kardex.component.scss',
})
export class WarehouseKardexComponent {
  readonly allWarehouses = 'همه انبارها';
  readonly movementTypes: { value: KardexMovementType | 'all'; label: string }[] = [
    { value: 'all', label: 'همه عملیات' },
    { value: 'opening', label: 'موجودی اول دوره' },
    { value: 'receipt', label: 'رسید انبار' },
    { value: 'issue', label: 'حواله خروج' },
    { value: 'return', label: 'برگشت از مصرف' },
    { value: 'transfer-in', label: 'انتقال ورودی' },
    { value: 'transfer-out', label: 'انتقال خروجی' },
    { value: 'adjustment', label: 'اصلاح موجودی' },
  ];

  readonly products: KardexProduct[] = [
    { code: '02010101', name: 'فیلتر اصلی', unit: 'عدد' },
    { code: '02010201', name: 'فیلتر هوا', unit: 'عدد' },
    { code: '03010101', name: 'روغن موتور 10W-40', unit: 'لیتر' },
    { code: '0101010101', name: 'بچ مواد اولیه ۱۴۰۳-۰۱', unit: 'کیلوگرم' },
  ];

  warehouses: string[] = ['انبار مرکزی', 'انبار قطعات', 'انبار مواد مصرفی', 'انبار سوخت'];
  selectedWarehouse = 'انبار قطعات';
  selectedProductCode = '02010101';
  selectedMovementType: KardexMovementType | 'all' = 'all';
  searchTerm = '';
  dateFrom = '';
  dateTo = '';
  toast = '';
  openDatePicker: 'from' | 'to' | null = null;
  calendarYear = 1403;
  calendarMonth = 1;
  readonly calendarWeekdays = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
  private readonly persianPartsFormatter = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', {
    year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC',
  });
  private readonly persianMonthFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    month: 'long', timeZone: 'UTC',
  });
  private readonly persianNumberFormatter = new Intl.NumberFormat('fa-IR');

  get calendarTitle(): string {
    return `${this.persianMonthFormatter.format(this.persianMonthStart(this.calendarYear, this.calendarMonth))} ${this.persianNumberFormatter.format(this.calendarYear)}`;
  }

  get calendarDays(): { value: string; label: string; inMonth: boolean; disabled: boolean }[] {
    const firstDay = this.persianMonthStart(this.calendarYear, this.calendarMonth);
    const offset = (firstDay.getUTCDay() + 1) % 7;
    const start = new Date(firstDay.getTime() - offset * 86400000);
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start.getTime() + index * 86400000);
      const parts = this.getPersianDateParts(date);
      const value = this.formatDate(parts.year, parts.month, parts.day);
      return {
        value,
        label: this.persianNumberFormatter.format(parts.day),
        inMonth: parts.year === this.calendarYear && parts.month === this.calendarMonth,
        disabled: this.isCalendarDayDisabled(value),
      };
    });
  }

  showDatePicker(which: 'from' | 'to'): void {
    if (this.openDatePicker === which) {
      this.openDatePicker = null;
      return;
    }
    this.openDatePicker = which;
    const currentValue = which === 'from' ? this.dateFrom : this.dateTo;
    const referenceValue = currentValue || (which === 'from' ? this.dateTo : this.dateFrom);
    const parts = referenceValue ? this.parseDate(referenceValue) : this.getPersianDateParts(new Date());
    const initial = parts ?? this.getPersianDateParts(new Date());
    this.calendarYear = initial.year;
    this.calendarMonth = initial.month;
  }

  shiftCalendarMonth(delta: number): void {
    this.calendarMonth += delta;
    if (this.calendarMonth < 1) {
      this.calendarMonth = 12;
      this.calendarYear--;
    } else if (this.calendarMonth > 12) {
      this.calendarMonth = 1;
      this.calendarYear++;
    }
  }

  selectCalendarDate(value: string): void {
    if (!this.openDatePicker || this.isCalendarDayDisabled(value)) return;
    if (this.openDatePicker === 'from') this.dateFrom = value;
    else this.dateTo = value;
    this.openDatePicker = null;
  }

  private isCalendarDayDisabled(value: string): boolean {
    const from = this.normalizeDate(this.dateFrom);
    const to = this.normalizeDate(this.dateTo);
    return this.openDatePicker === 'from' ? !!to && value > to
      : this.openDatePicker === 'to' ? !!from && value < from : false;
  }

  private persianMonthStart(year: number, month: number): Date {
    const approximate = Date.UTC(year + 621, 2, 20) + (month - 1) * 31 * 86400000;
    for (let offset = -40; offset <= 40; offset++) {
      const candidate = new Date(approximate + offset * 86400000);
      const parts = this.getPersianDateParts(candidate);
      if (parts.year === year && parts.month === month && parts.day === 1) return candidate;
    }
    return new Date(approximate);
  }

  private getPersianDateParts(date: Date): { year: number; month: number; day: number } {
    const parts = this.persianPartsFormatter.formatToParts(date);
    const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
    return { year: value('year'), month: value('month'), day: value('day') };
  }

  private parseDate(value: string): { year: number; month: number; day: number } | null {
    const match = this.normalizeDate(value).match(/^(\d{3,4})\/(\d{1,2})\/(\d{1,2})$/);
    return match ? { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) } : null;
  }

  displayPersianDate(value: string): string {
    const parts = this.parseDate(value);
    return parts
      ? `${this.persianNumberFormatter.format(parts.year)}/${this.persianNumberFormatter.format(parts.month).padStart(2, '۰')}/${this.persianNumberFormatter.format(parts.day).padStart(2, '۰')}`
      : '';
  }

  private formatDate(year: number, month: number, day: number): string {
    return `${year}/${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`;
  }


  // Demo ledger rows; replace this collection with the inventory movement API.
  movements: KardexMovement[] = [
    { id: 1, date: '1403/09/01', documentNumber: 'OP-1403-001', documentType: 'opening', warehouse: 'انبار قطعات', productCode: '02010101', productName: 'فیلتر اصلی', description: 'موجودی اول دوره', quantityIn: 100, quantityOut: 0, unitCost: 175000 },
    { id: 2, date: '1403/09/05', documentNumber: 'RC-1403-002', documentType: 'receipt', warehouse: 'انبار قطعات', productCode: '02010101', productName: 'فیلتر اصلی', description: 'خرید از پارس فیلتر', quantityIn: 40, quantityOut: 0, unitCost: 185000 },
    { id: 3, date: '1403/09/08', documentNumber: 'EX-1403-014', documentType: 'issue', warehouse: 'انبار قطعات', productCode: '02010101', productName: 'فیلتر اصلی', description: 'تحویل به واحد تعمیرات', quantityIn: 0, quantityOut: 15, unitCost: 185000 },
    { id: 4, date: '1403/09/12', documentNumber: 'TR-1403-003', documentType: 'transfer-out', warehouse: 'انبار قطعات', productCode: '02010101', productName: 'فیلتر اصلی', description: 'انتقال به انبار مرکزی', quantityIn: 0, quantityOut: 10, unitCost: 185000 },
    { id: 5, date: '1403/09/18', documentNumber: 'RT-1403-002', documentType: 'return', warehouse: 'انبار قطعات', productCode: '02010101', productName: 'فیلتر اصلی', description: 'برگشت کالای مصرف‌نشده', quantityIn: 2, quantityOut: 0, unitCost: 185000 },
    { id: 6, date: '1403/09/20', documentNumber: 'RC-1403-009', documentType: 'receipt', warehouse: 'انبار قطعات', productCode: '02010101', productName: 'فیلتر اصلی', description: 'رسید خرید تکمیلی', quantityIn: 25, quantityOut: 0, unitCost: 190000 },
    { id: 7, date: '1403/09/01', documentNumber: 'OP-1403-002', documentType: 'opening', warehouse: 'انبار مرکزی', productCode: '03010101', productName: 'روغن موتور 10W-40', description: 'موجودی اول دوره', quantityIn: 300, quantityOut: 0, unitCost: 390000 },
    { id: 8, date: '1403/09/18', documentNumber: 'RC-1403-001', documentType: 'receipt', warehouse: 'انبار مرکزی', productCode: '03010101', productName: 'روغن موتور 10W-40', description: 'رسید خرید داخلی', quantityIn: 80, quantityOut: 0, unitCost: 420000 },
    { id: 9, date: '1403/09/22', documentNumber: 'EX-1403-021', documentType: 'issue', warehouse: 'انبار مرکزی', productCode: '03010101', productName: 'روغن موتور 10W-40', description: 'مصرف کارگاه', quantityIn: 0, quantityOut: 45, unitCost: 420000 },
    { id: 10, date: '1403/09/01', documentNumber: 'OP-1403-003', documentType: 'opening', warehouse: 'انبار مواد مصرفی', productCode: '02010201', productName: 'فیلتر هوا', description: 'موجودی اول دوره', quantityIn: 60, quantityOut: 0, unitCost: 90000 },
    { id: 11, date: '1403/09/07', documentNumber: 'RC-1403-011', documentType: 'receipt', warehouse: 'انبار مواد مصرفی', productCode: '02010201', productName: 'فیلتر هوا', description: 'خرید از تامین‌کننده', quantityIn: 35, quantityOut: 0, unitCost: 96000 },
    { id: 12, date: '1403/09/25', documentNumber: 'EX-1403-026', documentType: 'issue', warehouse: 'انبار مواد مصرفی', productCode: '02010201', productName: 'فیلتر هوا', description: 'تحویل به واحد فنی', quantityIn: 0, quantityOut: 12, unitCost: 96000 },
    { id: 13, date: '1403/09/01', documentNumber: 'OP-1403-004', documentType: 'opening', warehouse: 'انبار سوخت', productCode: '0101010101', productName: 'بچ مواد اولیه ۱۴۰۳-۰۱', description: 'موجودی اول دوره', quantityIn: 1200, quantityOut: 0, unitCost: 18500 },
    { id: 14, date: '1403/09/22', documentNumber: 'AD-1403-002', documentType: 'adjustment', warehouse: 'انبار سوخت', productCode: '0101010101', productName: 'بچ مواد اولیه ۱۴۰۳-۰۱', description: 'اصلاح مثبت پس از شمارش', quantityIn: 8, quantityOut: 0, unitCost: 18500 },
  ];

  constructor() {
    this.loadWarehouses();
  }

  get selectedProduct(): KardexProduct | undefined {
    return this.products.find((product) => product.code === this.selectedProductCode);
  }

  get scopedMovements(): KardexMovement[] {
    return this.movements
      .filter((movement) => this.selectedProductCode && movement.productCode === this.selectedProductCode)
      .filter((movement) => this.selectedWarehouse === this.allWarehouses || movement.warehouse === this.selectedWarehouse)
      .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  }

  get allRows(): KardexRow[] {
    let balance = 0;
    let balanceValue = 0;
    return this.scopedMovements.map((movement) => {
      const averageCost = balance > 0 ? balanceValue / balance : movement.unitCost;
      const incomingValue = movement.quantityIn * movement.unitCost;
      const outgoingValue = movement.quantityOut * averageCost;
      balance += movement.quantityIn - movement.quantityOut;
      balanceValue += incomingValue - outgoingValue;
      return { ...movement, balance, incomingValue, outgoingValue, balanceValue };
    });
  }

  get filteredMovements(): KardexMovement[] {
    const term = this.searchTerm.trim().toLocaleLowerCase();
    const from = this.normalizeDate(this.dateFrom);
    const to = this.normalizeDate(this.dateTo);
    return this.scopedMovements
      .filter((movement) => this.selectedMovementType === 'all' || movement.documentType === this.selectedMovementType)
      .filter((movement) => !from || movement.date >= from)
      .filter((movement) => !to || movement.date <= to)
      .filter((movement) => !term || [movement.documentNumber, movement.productCode, movement.productName, movement.description, movement.warehouse]
        .some((value) => value.toLocaleLowerCase().includes(term)));
  }

  get rows(): KardexRow[] {
    const visibleIds = new Set(this.filteredMovements.map((movement) => movement.id));
    return this.allRows.filter((row) => visibleIds.has(row.id));
  }

  get totalIncoming(): number {
    return this.filteredMovements.reduce((sum, movement) => sum + movement.quantityIn, 0);
  }

  get totalOutgoing(): number {
    return this.filteredMovements.reduce((sum, movement) => sum + movement.quantityOut, 0);
  }

  get closingRow(): KardexRow | undefined {
    const to = this.normalizeDate(this.dateTo);
    const eligibleRows = this.allRows.filter((row) => !to || row.date <= to);
    return eligibleRows[eligibleRows.length - 1];
  }

  get currentBalance(): number {
    return this.closingRow?.balance ?? 0;
  }

  get currentBalanceValue(): number {
    return this.closingRow?.balanceValue ?? 0;
  }

  get movementCount(): number {
    return this.filteredMovements.length;
  }

  movementTypeLabel(type: KardexMovementType): string {
    return this.movementTypes.find((item) => item.value === type)?.label ?? type;
  }

  movementTone(type: KardexMovementType): string {
    if (type === 'receipt' || type === 'return' || type === 'transfer-in' || (type === 'adjustment')) return 'in';
    if (type === 'issue' || type === 'transfer-out') return 'out';
    return 'opening';
  }

  resetFilters(): void {
    this.selectedWarehouse = this.allWarehouses;
    this.selectedProductCode = this.products[0]?.code ?? '';
    this.selectedMovementType = 'all';
    this.searchTerm = '';
    this.dateFrom = '';
    this.dateTo = '';
  }

  exportCsv(): void {
    const header = ['تاریخ', 'شماره سند', 'نوع عملیات', 'انبار', 'کد کالا', 'نام کالا', 'شرح', 'وارده', 'صادره', 'مانده', 'نرخ واحد', 'ارزش وارده', 'ارزش صادره', 'ارزش مانده'];
    const data = this.rows.map((row) => [
      row.date, row.documentNumber, this.movementTypeLabel(row.documentType), row.warehouse,
      row.productCode, row.productName, row.description, row.quantityIn, row.quantityOut,
      row.balance, row.unitCost, row.incomingValue, row.outgoingValue, row.balanceValue,
    ]);
    const csv = [header, ...data].map((line) => line.map((value) => '"' + String(value ?? '').replace(/"/g, '""') + '"').join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'warehouse-kardex.csv';
    anchor.click();
    URL.revokeObjectURL(url);
    this.notify('خروجی کاردکس آماده شد.');
  }

  print(): void {
    window.print();
  }

  private normalizeDate(value: string): string {
    const normalized = value.replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
      .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
      .replace(/-/g, '/').trim();
    const match = normalized.match(/^(\d{3,4})\/(\d{1,2})\/(\d{1,2})$/);
    return match ? match[1] + '/' + match[2].padStart(2, '0') + '/' + match[3].padStart(2, '0') : normalized;
  }

  private loadWarehouses(): void {
    try {
      const raw = localStorage.getItem('wms-warehouse-location-editor-v3');
      if (raw) {
        const saved = JSON.parse(raw) as Array<{ name?: string }>;
        const names = saved.map((item) => item.name?.trim()).filter((name): name is string => !!name);
        if (names.length) this.warehouses = [...new Set(names)];
      }
    } catch {
      // Keep the fallback warehouse list when no valid layout is saved.
    }
    if (!this.warehouses.includes(this.selectedWarehouse)) {
      this.selectedWarehouse = this.warehouses[0] ?? this.allWarehouses;
    }
  }

  private notify(message: string): void {
    this.toast = message;
    window.setTimeout(() => (this.toast = ''), 2600);
  }
}
