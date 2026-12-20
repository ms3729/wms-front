import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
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
  { path: '**', redirectTo: 'dashboard' },
];
