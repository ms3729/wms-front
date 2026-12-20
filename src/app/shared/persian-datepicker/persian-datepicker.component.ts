import { Component, ElementRef, HostListener, OnDestroy, ViewChild, forwardRef, inject } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import {
  JALALI_MONTHS,
  JALALI_WEEKDAYS,
  JalaliDate,
  formatJalali,
  jalaliMonthLength,
  jalaliWeekday,
  parseJalali,
  todayJalali,
} from '../jalali';

@Component({
  selector: 'app-persian-datepicker',
  standalone: true,
  templateUrl: './persian-datepicker.component.html',
  styleUrl: './persian-datepicker.component.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => PersianDatepickerComponent),
      multi: true,
    },
  ],
})
export class PersianDatepickerComponent implements ControlValueAccessor, OnDestroy {
  private readonly host = inject(ElementRef<HTMLElement>);
  @ViewChild('popup') popup?: ElementRef<HTMLElement>;
  open = false;
  disabled = false;
  value = '';
  viewYear = todayJalali().year;
  viewMonth = todayJalali().month;
  popupTop = 0;
  popupLeft = 0;
  readonly weekdays = JALALI_WEEKDAYS;
  private readonly onScroll = () => this.positionPopup();

  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  get monthLabel(): string {
    return `${JALALI_MONTHS[this.viewMonth - 1]} ${this.viewYear}`;
  }

  get days(): Array<{ day: number | null; selected: boolean; today: boolean }> {
    const length = jalaliMonthLength(this.viewYear, this.viewMonth);
    const offset = jalaliWeekday({ year: this.viewYear, month: this.viewMonth, day: 1 });
    const selected = parseJalali(this.value);
    const today = todayJalali();
    const cells: Array<{ day: number | null; selected: boolean; today: boolean }> = [];
    for (let i = 0; i < offset; i++) cells.push({ day: null, selected: false, today: false });
    for (let day = 1; day <= length; day++) {
      cells.push({
        day,
        selected: !!selected && selected.year === this.viewYear && selected.month === this.viewMonth && selected.day === day,
        today: today.year === this.viewYear && today.month === this.viewMonth && today.day === day,
      });
    }
    return cells;
  }

  writeValue(value: string | null): void {
    this.value = value ?? '';
    const parsed = parseJalali(this.value);
    if (parsed) {
      this.viewYear = parsed.year;
      this.viewMonth = parsed.month;
    }
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
  }

  toggle(): void {
    if (this.disabled) return;
    this.open = !this.open;
    if (this.open) {
      const parsed = parseJalali(this.value) ?? todayJalali();
      this.viewYear = parsed.year;
      this.viewMonth = parsed.month;
      setTimeout(() => this.attachPopup());
      window.addEventListener('scroll', this.onScroll, true);
    } else {
      this.detachPopup();
    }
  }

  prevMonth(): void {
    if (this.viewMonth === 1) {
      this.viewMonth = 12;
      this.viewYear -= 1;
    } else {
      this.viewMonth -= 1;
    }
  }

  nextMonth(): void {
    if (this.viewMonth === 12) {
      this.viewMonth = 1;
      this.viewYear += 1;
    } else {
      this.viewMonth += 1;
    }
  }

  pick(day: number | null): void {
    if (!day) return;
    const date: JalaliDate = { year: this.viewYear, month: this.viewMonth, day };
    this.value = formatJalali(date);
    this.onChange(this.value);
    this.onTouched();
    this.open = false;
    this.detachPopup();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.open) return;
    const target = event.target as Node;
    if (this.host.nativeElement.contains(target) || this.popup?.nativeElement.contains(target)) return;
    this.open = false;
    this.detachPopup();
    this.onTouched();
  }

  @HostListener('window:resize')
  onResize(): void {
    this.positionPopup();
  }

  ngOnDestroy(): void {
    this.detachPopup();
  }

  private attachPopup(): void {
    const el = this.popup?.nativeElement;
    if (!el) return;
    if (el.parentElement !== document.body) document.body.appendChild(el);
    this.positionPopup();
  }

  private detachPopup(): void {
    window.removeEventListener('scroll', this.onScroll, true);
  }

  private positionPopup(): void {
    if (!this.open) return;
    const anchor = this.host.nativeElement.getBoundingClientRect();
    const width = 276;
    const height = 320;
    let left = anchor.right - width;
    if (left < 8) left = 8;
    if (left + width > window.innerWidth - 8) left = Math.max(8, window.innerWidth - width - 8);
    let top = anchor.bottom + 6;
    if (top + height > window.innerHeight - 8) top = Math.max(8, anchor.top - height - 6);
    this.popupTop = top;
    this.popupLeft = left;
  }
}
