import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'product-tree' },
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
  { path: '**', redirectTo: 'product-tree' },
];
