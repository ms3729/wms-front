import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';

interface WarehouseDimensions { length: number; width: number; height: number; }
interface WarehouseLocation { id: string; floor: number; row: number; rack: number; level: number; allowedProducts: string[]; }
interface WarehouseRow { number: number; racks: number; }
interface WarehouseConfig {
  name: string;
  dimensions: WarehouseDimensions;
  rows: WarehouseRow[];
  levelsPerRack: number;
  floorsCount: number;
  locations: WarehouseLocation[];
}
interface WarehouseZone { title: string; subtitle: string; tone: string; }

@Component({
  selector: 'app-warehouse-locations',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './warehouse-locations.component.html',
  styleUrl: './warehouse-locations.component.scss',
})
export class WarehouseLocationsComponent implements OnInit {
  readonly storageKey = 'wms-warehouse-layout-v1';
  readonly zones: WarehouseZone[] = [
    { title: 'میوه و مواد تازه', subtitle: 'Fresh Produce', tone: 'mint' },
    { title: 'محصولات روزانه', subtitle: 'Daily Products', tone: 'rose' },
    { title: 'مواد غذایی منجمد', subtitle: 'Frozen Food', tone: 'teal' },
    { title: 'لوازم چوبی', subtitle: 'Wooden Furniture', tone: 'sand' },
    { title: 'منسوجات', subtitle: 'Textiles Material', tone: 'blue' },
    { title: 'قطعات خودرو', subtitle: 'Automotive Parts', tone: 'slate' },
    { title: 'مصالح ساختمانی', subtitle: 'Building Materials', tone: 'stone' },
    { title: 'لوازم بهداشتی', subtitle: 'Health & Beauty', tone: 'lavender' },
    { title: 'لوازم اداری', subtitle: 'Office Supplies', tone: 'lime' },
    { title: 'لوازم نظافت', subtitle: 'Cleaning Supplies', tone: 'peach' },
    { title: 'الکترونیک', subtitle: 'Electronics', tone: 'ice' },
    { title: 'نوشیدنی‌ها', subtitle: 'Beverages', tone: 'sky' },
  ];
  warehouseName = 'انبار مرکزی';
  dimensions: WarehouseDimensions = { length: 60, width: 32, height: 8 };
  rowCount = 3;
  racksPerRow = 4;
  levelsPerRack = 4;
  floorsCount = 3;
  activeFloor = 1;
  zoom = 1;
  showSettings = false;
  rows: WarehouseRow[] = [];
  locations: WarehouseLocation[] = [];
  selectedLocation: WarehouseLocation | null = null;
  productInput = '';
  toast = '';

  ngOnInit(): void {
    const saved = this.readSaved();
    if (saved) {
      this.warehouseName = saved.name;
      this.dimensions = saved.dimensions;
      this.rows = saved.rows;
      this.locations = saved.locations.map((location: any) => ({ floor: 1, ...location }));
      this.rowCount = saved.rows.length || 1;
      this.racksPerRow = saved.rows[0]?.racks ?? 1;
      this.levelsPerRack = saved.levelsPerRack;
      this.floorsCount = saved.floorsCount ?? 3;
    } else {
      this.applyLayout(false);
    }
  }

  applyLayout(showMessage = true): void {
    this.rowCount = this.clamp(this.rowCount, 1, 30);
    this.racksPerRow = this.clamp(this.racksPerRow, 1, 30);
    this.levelsPerRack = this.clamp(this.levelsPerRack, 1, 20);
    this.floorsCount = this.clamp(this.floorsCount, 1, 10);
    this.activeFloor = Math.min(this.activeFloor, this.floorsCount);
    this.rows = Array.from({ length: this.rowCount }, (_, index) => ({ number: index + 1, racks: this.racksPerRow }));
    const previous = new Map(this.locations.map((location) => [location.id, location.allowedProducts]));
    this.locations = Array.from({ length: this.floorsCount }, (_, floorIndex) =>
      this.rows.flatMap((row) =>
        Array.from({ length: row.racks }, (_, rackIndex) =>
          Array.from({ length: this.levelsPerRack }, (_, levelIndex) => {
            const floor = floorIndex + 1;
            const id = this.locationId(floor, row.number, rackIndex + 1, levelIndex + 1);
            return { id, floor, row: row.number, rack: rackIndex + 1, level: levelIndex + 1, allowedProducts: previous.get(id) ?? [] };
          }),
        ).flat(),
      ),
    ).flat();
    this.selectedLocation = this.selectedLocation
      ? this.locations.find((item) => item.id === this.selectedLocation?.id) ?? null
      : null;
    if (showMessage) this.notify('چیدمان انبار به‌روزرسانی شد.');
  }

  selectFloor(floor: number): void {
    this.activeFloor = floor;
    this.selectedLocation = null;
    this.productInput = '';
  }

  selectLocation(location: WarehouseLocation): void {
    this.selectedLocation = location;
    this.productInput = location.allowedProducts.join('، ');
  }

  getFloorLocations(): WarehouseLocation[] {
    return this.locations.filter((location) => location.floor === this.activeFloor);
  }

  getZoneRestrictedCount(zoneIndex: number): number {\n    return this.getZoneLocations(zoneIndex).filter((location) => location.allowedProducts.length > 0).length;\n  }\n\n  getZoneLocations(zoneIndex: number): WarehouseLocation[] {
    const all = this.getFloorLocations();
    const chunkSize = Math.ceil(all.length / this.zones.length);
    return all.slice(zoneIndex * chunkSize, (zoneIndex + 1) * chunkSize);
  }

  range(count: number): number[] {
    return Array.from({ length: Math.max(0, count) }, (_, index) => index);
  }

  changeZoom(delta: number): void {
    this.zoom = Math.min(1.25, Math.max(0.75, Number((this.zoom + delta).toFixed(2))));
  }

  saveAllowedProducts(): void {
    if (!this.selectedLocation) return;
    this.selectedLocation.allowedProducts = this.productInput
      .split(/[,،؛;\n]/).map((item) => item.trim())
      .filter((item, index, all) => !!item && all.indexOf(item) === index);
    this.notify('کالاهای مجاز این موقعیت ذخیره شد.');
    this.save();
  }

  removeAllowedProducts(): void {
    if (!this.selectedLocation) return;
    this.selectedLocation.allowedProducts = [];
    this.productInput = '';
    this.notify('محدودیت کالایی این موقعیت پاک شد.');
    this.save();
  }

  save(): void {
    const config: WarehouseConfig = {
      name: this.warehouseName.trim() || 'انبار جدید',
      dimensions: this.dimensions,
      rows: this.rows,
      levelsPerRack: this.levelsPerRack,
      floorsCount: this.floorsCount,
      locations: this.locations,
    };
    localStorage.setItem(this.storageKey, JSON.stringify(config));
    this.notify('تغییرات انبار ذخیره شد.');
  }

  get locationCount(): number { return this.locations.length; }
  get restrictedCount(): number { return this.locations.filter((location) => location.allowedProducts.length > 0).length; }
  get activeFloorCount(): number { return this.getFloorLocations().length; }

  private readSaved(): WarehouseConfig | null {
    try {
      const raw = localStorage.getItem(this.storageKey);
      return raw ? JSON.parse(raw) as WarehouseConfig : null;
    } catch { return null; }
  }

  private locationId(floor: number, row: number, rack: number, level: number): string {
    return `F${String(floor).padStart(2, '0')}-R${String(row).padStart(2, '0')}-S${String(rack).padStart(2, '0')}-L${String(level).padStart(2, '0')}`;
  }

  private clamp(value: number, min: number, max: number): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? Math.min(max, Math.max(min, Math.floor(parsed))) : min;
  }

  private notify(message: string): void {
    this.toast = message;
    window.setTimeout(() => (this.toast = ''), 2600);
  }
}
