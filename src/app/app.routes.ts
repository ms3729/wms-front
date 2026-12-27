import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: '/dashboard' },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
  },
  {
    path: 'product-tree',
    loadComponent: () =>
      import('./features/product-tree/product-tree.component').then(
        (m) => m.ProductTreeComponent,
      ),
  },
  {
    path: 'warehouse-locations',
    loadComponent: () =>
      import('./features/warehouse-locations/warehouse-locations.component').then(
        (m) => m.WarehouseLocationsComponent,
      ),
  },
  {
    path: 'measurement-units',
    loadComponent: () =>
      import('./features/measurement-units/measurement-units.component').then(
        (m) => m.MeasurementUnitsComponent,
      ),
  },
  {
    path: 'purchase-order',
    loadComponent: () =>
      import('./features/purchase-order/purchase-order.component').then(
        (m) => m.PurchaseOrderComponent,
      ),
  },
  {
    path: 'goods-exit-request',
    loadComponent: () =>
      import('./features/goods-exit-request/goods-exit-request.component').then(
        (m) => m.GoodsExitRequestComponent,
      ),
  },
  {
    path: 'goods-warehouse-request',
    loadComponent: () =>
      import('./features/goods-warehouse-request/goods-warehouse-request.component').then(
        (m) => m.GoodsWarehouseRequestComponent,
      ),
  },
  {
    path: 'warehouse-receipt',
    loadComponent: () =>
      import('./features/warehouse-receipt/warehouse-receipt.component').then(
        (m) => m.WarehouseReceiptComponent,
      ),
  },
  {
    path: 'warehouse-kardex',
    loadComponent: () =>
      import('./features/warehouse-kardex/warehouse-kardex.component').then(
        (m) => m.WarehouseKardexComponent,
      ),
  },
  {
    path: 'inventory/issue',
    data: { kind: 'issue' },
    loadComponent: () => import('./features/inventory-document/inventory-document.component').then((m) => m.InventoryDocumentComponent),
  },
  {
    path: 'inventory/transfer',
    data: { kind: 'transfer' },
    loadComponent: () => import('./features/inventory-document/inventory-document.component').then((m) => m.InventoryDocumentComponent),
  },
  {
    path: 'inventory/adjustment',
    data: { kind: 'adjustment' },
    loadComponent: () => import('./features/inventory-document/inventory-document.component').then((m) => m.InventoryDocumentComponent),
  },
  {
    path: 'inventory/stocktake',
    data: { kind: 'stocktake' },
    loadComponent: () => import('./features/inventory-document/inventory-document.component').then((m) => m.InventoryDocumentComponent),
  },
  {
    path: 'inventory/return-consumption',
    data: { kind: 'return-consumption' },
    loadComponent: () => import('./features/inventory-document/inventory-document.component').then((m) => m.InventoryDocumentComponent),
  },
  {
    path: 'inventory/return-supplier',
    data: { kind: 'return-supplier' },
    loadComponent: () => import('./features/inventory-document/inventory-document.component').then((m) => m.InventoryDocumentComponent),
  },
  {
    path: 'warehouse/putaway',
    data: { kind: 'putaway' },
    loadComponent: () => import('./features/warehouse-operations/warehouse-operations.component').then((m) => m.WarehouseOperationsComponent),
  },
  {
    path: 'warehouse/picking',
    data: { kind: 'picking' },
    loadComponent: () => import('./features/warehouse-operations/warehouse-operations.component').then((m) => m.WarehouseOperationsComponent),
  },
  {
    path: 'warehouse/packing',
    data: { kind: 'packing' },
    loadComponent: () => import('./features/warehouse-operations/warehouse-operations.component').then((m) => m.WarehouseOperationsComponent),
  },
  {
    path: 'warehouse/quality',
    data: { kind: 'quality' },
    loadComponent: () => import('./features/warehouse-operations/warehouse-operations.component').then((m) => m.WarehouseOperationsComponent),
  },
  {
    path: 'warehouse/labels',
    data: { kind: 'labels' },
    loadComponent: () => import('./features/warehouse-operations/warehouse-operations.component').then((m) => m.WarehouseOperationsComponent),
  },
  { path: '**', redirectTo: '/dashboard' },
];
