import { Component, OnInit, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DashboardMockService } from '../../core/services/dashboard.mock.service';
import {
  DashboardData,
  ReorderItem,
  ReorderSeverity,
  UsagePeriod,
} from '../../core/models/dashboard.models';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [DecimalPipe, RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  private readonly dashboard = inject(DashboardMockService);

  loading = true;
  period: UsagePeriod = 'month';
  filter: 'all' | ReorderSeverity = 'all';
  data: DashboardData | null = null;
  page = 1;
  readonly pageSize = 5;

  ngOnInit(): void {
    this.reload();
  }

  setPeriod(period: UsagePeriod): void {
    if (this.period === period) return;
    this.period = period;
    this.reload();
  }

  setFilter(filter: 'all' | ReorderSeverity): void {
    this.filter = filter;
    this.page = 1;
  }

  get filteredItems(): ReorderItem[] {
    const items = this.data?.reorderItems ?? [];
    if (this.filter === 'all') return items;
    return items.filter((item) => item.severity === this.filter);
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredItems.length / this.pageSize));
  }

  get pageNumbers(): number[] {
    return Array.from({ length: this.totalPages }, (_, index) => index + 1);
  }

  get pagedItems(): ReorderItem[] {
    const start = (this.page - 1) * this.pageSize;
    return this.filteredItems.slice(start, start + this.pageSize);
  }

  get rangeStart(): number {
    if (this.filteredItems.length === 0) return 0;
    return (this.page - 1) * this.pageSize + 1;
  }

  get rangeEnd(): number {
    return Math.min(this.page * this.pageSize, this.filteredItems.length);
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.page = page;
  }

  reload(): void {
    this.loading = true;
    this.dashboard.getDashboard(this.period).subscribe((data) => {
      this.data = data;
      this.page = Math.min(this.page, Math.max(1, Math.ceil(this.filteredItems.length / this.pageSize)));
      this.loading = false;
    });
  }

  severityLabel(severity: ReorderSeverity): string {
    return severity === 'critical' ? 'بحرانی' : 'نزدیک نقطه سفارش';
  }

  periodLabel(): string {
    return this.period === 'week' ? '۷ روز اخیر' : '۳۰ روز اخیر';
  }
}
