import { Injectable } from '@angular/core';
import { Observable, delay, of } from 'rxjs';
import {
  DashboardData,
  DonutSlice,
  InventorySnapshot,
  ReorderItem,
  UsageItem,
  UsagePeriod,
} from '../models/dashboard.models';
import { DASHBOARD_INVENTORY, USAGE_MONTH, USAGE_WEEK } from './dashboard.seed';

const LATENCY_MS = 280;
const NEAR_FACTOR = 1.2;
const USAGE_COLORS = ['#2563eb', '#0ea5e9', '#0891b2', '#059669', '#d97706', '#e11d48', '#64748b'];

@Injectable({ providedIn: 'root' })
export class DashboardMockService {
  getDashboard(period: UsagePeriod = 'month'): Observable<DashboardData> {
    return of(this.build(period)).pipe(delay(LATENCY_MS));
  }

  private build(period: UsagePeriod): DashboardData {
    const reorderItems = DASHBOARD_INVENTORY.map((item) => this.toReorder(item))
      .filter((item) => item.ratio <= NEAR_FACTOR)
      .sort((a, b) => a.ratio - b.ratio);

    const rawUsage = period === 'week' ? USAGE_WEEK : USAGE_MONTH;
    const usage = this.toUsage(rawUsage);
    const usageTotal = usage.reduce((sum, item) => sum + item.quantity, 0);

    return {
      kpis: {
        trackedItems: DASHBOARD_INVENTORY.length,
        inStockCount: DASHBOARD_INVENTORY.filter((item) => item.currentStock > 0).length,
        nearReorder: reorderItems.length,
        critical: reorderItems.filter((item) => item.severity === 'critical').length,
        monthlyUsage: USAGE_MONTH.reduce((sum, item) => sum + item.quantity, 0),
      },
      reorderItems,
      usage,
      donut: this.toDonut(usage),
      usageTotal,
    };
  }

  private toReorder(item: InventorySnapshot): ReorderItem {
    const ratio = item.reorderPoint > 0 ? item.currentStock / item.reorderPoint : 1;
    const max = Math.max(item.maxStock, 1);
    return {
      ...item,
      severity: item.currentStock <= item.reorderPoint ? 'critical' : 'warning',
      fillPercent: Math.min(100, (item.currentStock / max) * 100),
      reorderMarkerPercent: Math.min(100, (item.reorderPoint / max) * 100),
      ratio,
      deficit: Math.max(0, item.reorderPoint - item.currentStock),
    };
  }

  private toUsage(rows: Omit<UsageItem, 'percent' | 'share' | 'color'>[]): UsageItem[] {
    const max = Math.max(...rows.map((row) => row.quantity), 1);
    const total = rows.reduce((sum, row) => sum + row.quantity, 0) || 1;
    return rows.map((row, index) => ({
      ...row,
      percent: (row.quantity / max) * 100,
      share: (row.quantity / total) * 100,
      color: USAGE_COLORS[index % USAGE_COLORS.length],
    }));
  }

  private toDonut(usage: UsageItem[]): DonutSlice[] {
    const top = usage.slice(0, 5);
    const restQty = usage.slice(5).reduce((sum, item) => sum + item.quantity, 0);
    const slices = top.map((item) => ({
      label: item.name,
      quantity: item.quantity,
      color: item.color,
    }));
    if (restQty > 0) {
      slices.push({ label: 'سایر', quantity: restQty, color: USAGE_COLORS[6] });
    }
    const total = slices.reduce((sum, slice) => sum + slice.quantity, 0) || 1;
    let cursor = 0;
    return slices.map((slice) => {
      const value = (slice.quantity / total) * 100;
      const offset = cursor;
      cursor -= value;
      return { ...slice, value, offset };
    });
  }
}
