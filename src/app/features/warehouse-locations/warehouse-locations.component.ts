import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';

interface WarehouseDimensions { length: number; width: number; height: number; }
interface WarehouseLocation { id: string; row: number; rack: number; level: number; allowedProducts: string[]; }
interface WarehouseRow { number: number; racks: number; }
interface WarehouseConfig {
  name: string;
  dimensions: WarehouseDimensions;
  rows: WarehouseRow[];
  levelsPerRack: number;
  locations: WarehouseLocation[];
}

@Component({
  selector: 'app-warehouse-locations',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './warehouse-locations.component.html',
  styleUrl: './warehouse-locations.component.scss',
})
export class WarehouseLocationsComponent implements OnInit {
  readonly storageKey = 'wms-warehouse-layout-v1';
  warehouseName = 'انبار مرکزی';
  dimensions: WarehouseDimensions = { length: 60, width: 32, height: 8 };
  rowCount = 3;
  racksPerRow = 4;
  levelsPerRack = 4;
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
      this.locations = saved.locations;
      this.rowCount = saved.rows.length || 1;
      this.racksPerRow = saved.rows[0]?.racks ?? 1;
      this.levelsPerRack = saved.levelsPerRack;
    } else {
      this.applyLayout(false);
    }
  }

  applyLayout(showMessage = true): void {
    const rowCount = this.clamp(this.rowCount, 1, 30);
    const racksPerRow = this.clamp(this.racksPerRow, 1, 30);
    this.levelsPerRack = this.clamp(this.levelsPerRack, 1, 20);
    this.rowCount = rowCount;
    this.racksPerRow = racksPerRow;
    this.rows = Array.from({ length: rowCount }, (_, index) => ({ number: index + 1, racks: racksPerRow }));
    const previous = new Map(this.locations.map((location) => [location.id, location.allowedProducts]));
    this.locations = this.rows.flatMap((row) =>
      Array.from({ length: row.racks }, (_, rackIndex) =>
        Array.from({ length: this.levelsPerRack }, (_, levelIndex) => {
          const id = this.locationId(row.number, rackIndex + 1, levelIndex + 1);
          return {
            id,
            row: row.number,
            rack: rackIndex + 1,
            level: levelIndex + 1,
            allowedProducts: previous.get(id) ?? [],
          };
        }),
      ).flat(),
    );
    this.selectedLocation = this.selectedLocation
      ? this.locations.find((item) => item.id === this.selectedLocation?.id) ?? null
      : null;
    if (showMessage) this.notify('ساختار قفسه‌بندی به‌روزرسانی شد؛ کالاهای مجاز موجود حفظ شدند.');
  }

  addRow(): void {
    this.rowCount = this.clamp(this.rowCount + 1, 1, 30);
    this.applyLayout();
  }

  selectLocation(location: WarehouseLocation): void {
    this.selectedLocation = location;
    this.productInput = location.allowedProducts.join('، ');
  }

  saveAllowedProducts(): void {
    if (!this.selectedLocation) return;
    const products = this.productInput
      .split(/[,،؛;\n]/)
      .map((item) => item.trim())
      .filter((item, index, all) => !!item && all.indexOf(item) === index);
    this.selectedLocation.allowedProducts = products;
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
      locations: this.locations,
    };
    localStorage.setItem(this.storageKey, JSON.stringify(config));
  }

  range(count: number): number[] {
    return Array.from({ length: Math.max(0, count) }, (_, index) => index + 1);
  }

  getRackLocations(row: number, rack: number): WarehouseLocation[] {
    return this.locations.filter((location) => location.row === row && location.rack === rack)
      .sort((a, b) => a.level - b.level);
  }

  get locationCount(): number {
    return this.locations.length;
  }

  get restrictedCount(): number {
    return this.locations.filter((location) => location.allowedProducts.length > 0).length;
  }

  private readSaved(): WarehouseConfig | null {
    try {
      const raw = localStorage.getItem(this.storageKey);
      return raw ? JSON.parse(raw) as WarehouseConfig : null;
    } catch {
      return null;
    }
  }

  private locationId(row: number, rack: number, level: number): string {
    return `R${String(row).padStart(2, '0')}-S${String(rack).padStart(2, '0')}-L${String(level).padStart(2, '0')}`;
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
