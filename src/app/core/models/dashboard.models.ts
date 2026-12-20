export type ReorderSeverity = 'critical' | 'warning';
export type UsagePeriod = 'week' | 'month';

export interface InventorySnapshot {
  code: string;
  name: string;
  category: string;
  unit: string;
  unitName: string;
  currentStock: number;
  reorderPoint: number;
  maxStock: number;
}

export interface ReorderItem extends InventorySnapshot {
  severity: ReorderSeverity;
  fillPercent: number;
  reorderMarkerPercent: number;
  ratio: number;
  deficit: number;
}

export interface UsageItem {
  code: string;
  name: string;
  unitName: string;
  quantity: number;
  percent: number;
  share: number;
  color: string;
}

export interface DonutSlice {
  color: string;
  value: number;
  offset: number;
  label: string;
  quantity: number;
}

export interface DashboardKpis {
  trackedItems: number;
  inStockCount: number;
  nearReorder: number;
  critical: number;
  monthlyUsage: number;
}

export interface DashboardData {
  kpis: DashboardKpis;
  reorderItems: ReorderItem[];
  usage: UsageItem[];
  donut: DonutSlice[];
  usageTotal: number;
}
