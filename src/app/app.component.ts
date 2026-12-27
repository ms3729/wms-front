import { Component, HostListener, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {
  private readonly router = inject(Router);
  navOpen = false;
  pageTitle = 'داشبورد انبار';
  pageGroup = 'نمای کلی';

  private readonly pages = [
    { prefix: '/dashboard', group: 'نمای کلی', title: 'داشبورد انبار' },
    { prefix: '/product-tree', group: 'اطلاعات پایه', title: 'درختواره کالا' },
    { prefix: '/purchase-order', group: 'تامین کنندگان و انبار', title: 'سفارش خرید' },
    { prefix: '/goods-exit-request', group: 'تامین کنندگان و انبار', title: 'درخواست خروج کالا' },
    { prefix: '/goods-warehouse-request', group: 'تامین کنندگان و انبار', title: 'درخواست کالا از انبار' },
    { prefix: '/warehouse-receipt', group: 'تامین کنندگان و انبار', title: 'رسید انبار' },
    { prefix: '/warehouse-kardex', group: 'تامین کنندگان و انبار', title: 'کاردکس انبار' },
    { prefix: '/measurement-units', group: 'اطلاعات پایه', title: 'واحدهای شمارش' },
    { prefix: '/warehouse-locations', group: 'اطلاعات پایه', title: 'لوکیشن انبار' },
    { prefix: '/warehouse/putaway', group: 'اجرای عملیات انبار', title: 'جانمایی کالا' },
    { prefix: '/warehouse/picking', group: 'اجرای عملیات انبار', title: 'برداشت کالا' },
    { prefix: '/warehouse/packing', group: 'اجرای عملیات انبار', title: 'بسته‌بندی و ارسال' },
    { prefix: '/warehouse/quality', group: 'اجرای عملیات انبار', title: 'کنترل کیفیت و قرنطینه' },
    { prefix: '/warehouse/labels', group: 'اجرای عملیات انبار', title: 'مدیریت بارکد و برچسب' },
    { prefix: '/inventory/issue', group: 'عملیات موجودی', title: 'حواله خروج قطعی کالا' },
    { prefix: '/inventory/transfer', group: 'عملیات موجودی', title: 'انتقال بین انبارها' },
    { prefix: '/inventory/adjustment', group: 'عملیات موجودی', title: 'تعدیل موجودی' },
    { prefix: '/inventory/stocktake', group: 'عملیات موجودی', title: 'انبارگردانی' },
    { prefix: '/inventory/return-consumption', group: 'عملیات موجودی', title: 'برگشت کالا از مصرف' },
    { prefix: '/inventory/return-supplier', group: 'عملیات موجودی', title: 'برگشت کالا به تأمین‌کننده' },
  ];

  constructor() {
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe((event) => {
      this.navOpen = false;
      this.syncPage((event as NavigationEnd).urlAfterRedirects);
    });
    this.syncPage(this.router.url);
  }

  private syncPage(url: string): void {
    const path = url.split('?')[0];
    const match = this.pages.find((item) => path === item.prefix || path.startsWith(`${item.prefix}/`));
    this.pageTitle = match?.title ?? 'سامانه انبار';
    this.pageGroup = match?.group ?? '';
  }

  toggleNav(): void {
    this.navOpen = !this.navOpen;
  }

  closeNav(): void {
    this.navOpen = false;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.navOpen = false;
  }
}
