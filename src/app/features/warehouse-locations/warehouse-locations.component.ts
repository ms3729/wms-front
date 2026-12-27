import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ProductTreeMockService } from '../../core/services/product-tree.mock.service';
import { CodingSearchHit } from '../../core/models/coding.models';
import { barcodeWidth, code39Bars, productLocationBarcode } from '../../shared/barcode';

interface ProductOption { code: string; name: string; }
interface StoredGoods extends ProductOption { id: string; quantity?: number; unit?: string; packagingType?: string; weight?: number; batchId?: string; receivedAt?: string; }
interface WarehouseSlot { id: string; level: number; row: number; column: number; allowedProducts: ProductOption[]; goods: StoredGoods[]; }
interface WarehouseRack { id: string; name: string; x: number; y: number; slots: WarehouseSlot[]; goods: StoredGoods[]; capacitySlots: number; fifoEnabled: boolean; }
interface WarehousePallet { id: string; name: string; x: number; y: number; goods: StoredGoods[]; }
interface WarehouseRow { id: string; name: string; x1: number; y1: number; x2: number; y2: number; length: number; width: number; height: number; racks: WarehouseRack[]; }
interface WarehouseFloor { id: number; name: string; rows: WarehouseRow[]; pallets: WarehousePallet[]; goods: StoredGoods[]; }
interface WarehouseMap { id: string; name: string; length: number; width: number; height: number; floors: WarehouseFloor[]; }
interface GoodsTarget { type: 'floor' | 'pallet' | 'rack' | 'slot'; id: string; label: string; goods: StoredGoods[]; rack?: WarehouseRack; }

@Component({
  selector: 'app-warehouse-locations',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './warehouse-locations.component.html',
  styleUrl: './warehouse-locations.component.scss',
})
export class WarehouseLocationsComponent implements OnInit {
  private readonly productTree = inject(ProductTreeMockService);
  private readonly storageKey = 'wms-warehouse-location-editor-v3';
  warehouses: WarehouseMap[] = [];
  activeWarehouseId = '';
  warehouseName = 'انبار مرکزی';
  dimensions = { length: 60, width: 32, height: 8 };
  floors: WarehouseFloor[] = [];
  activeFloorId = 1;
  selectedRowId: string | null = null;
  selectedRackId: string | null = null;
  selectedSlot: WarehouseSlot | null = null;
  showSettings = false;
  drawMode = false;
  zoom = 1;
  toast = '';
  productSearch = '';
  productResults: ProductOption[] = [];
  goodsTarget: GoodsTarget | null = null;
  batchSelectedProducts: ProductOption[] = [];
  goodsQuantity: number | null = null;
  goodsWeight: number | null = null;
  goodsPackagingType = '';
  rackCellId = '';
  private movingPallet: string | null = null;
  private palletMoved = false;
  private palletDragOffset = { x: 0, y: 0 };
  protected pointerStart: { x: number; y: number } | null = null;
  drawingCurrent: { x: number; y: number } | null = null;
  private movingRack: { rowId: string; rackId: string } | null = null;
  private movingRow: { rowId: string; last: { x: number; y: number } } | null = null;
  private resizingRow: { rowId: string; end: 1 | 2 } | null = null;
  private rackDragOffset = { x: 0, y: 0 };

  ngOnInit(): void {
    const saved = this.readSaved();
    const storedWarehouses = Array.isArray(saved) ? saved : saved ? [saved] : [];
    this.warehouses = storedWarehouses.map((warehouse, index) => this.normalizeWarehouse(warehouse, index));
    if (!this.warehouses.length) {
      const initial: WarehouseMap = { id: this.makeId('WH'), name: 'انبار مرکزی', length: 60, width: 32, height: 8, floors: [this.createFloor(1)] };
      this.warehouses = [initial];
    }
    this.loadWarehouse(this.warehouses[0]);
    this.persistWarehouses();
  }

  get activeWarehouse(): WarehouseMap | undefined {
    return this.warehouses.find((warehouse) => warehouse.id === this.activeWarehouseId);
  }

  addWarehouse(): void {
    this.save();
    const index = this.warehouses.length + 1;
    const warehouse: WarehouseMap = {
      id: this.makeId('WH'), name: 'انبار جدید ' + index,
      length: 60, width: 32, height: 8, floors: [this.createFloor(1)],
    };
    this.warehouses.push(warehouse);
    this.loadWarehouse(warehouse);
    this.showSettings = true;
    this.persistWarehouses();
    this.notify('انبار جدید ایجاد شد. چیدمان آن مستقل از سایر انبارهاست.');
  }

  selectWarehouse(id: string): void {
    if (!id || id === this.activeWarehouseId) return;
    this.save();
    const warehouse = this.warehouses.find((item) => item.id === id);
    if (warehouse) {
      this.loadWarehouse(warehouse);
      this.goodsTarget = null;
      this.showSettings = false;
      this.drawMode = false;
    }
  }

  deleteActiveWarehouse(): void {
    if (this.warehouses.length <= 1) { this.notify('حداقل یک انبار باید وجود داشته باشد.'); return; }
    if (!window.confirm('انبار «' + this.warehouseName + '» و تمام چیدمان و اطلاعات کالای آن حذف شود؟')) return;
    this.warehouses = this.warehouses.filter((item) => item.id !== this.activeWarehouseId);
    this.loadWarehouse(this.warehouses[0]);
    this.persistWarehouses();
    this.notify('انبار حذف شد.');
  }

  private loadWarehouse(warehouse: WarehouseMap): void {
    this.activeWarehouseId = warehouse.id;
    this.warehouseName = warehouse.name;
    this.dimensions = { length: warehouse.length, width: warehouse.width, height: warehouse.height };
    this.floors = warehouse.floors;
    this.activeFloorId = this.floors[0]?.id ?? 1;
    this.selectedRowId = null;
    this.selectedRackId = null;
    this.selectedSlot = null;
    this.zoom = 1;
  }

  private normalizeWarehouse(warehouse: WarehouseMap, index: number): WarehouseMap {
    const floors = (warehouse.floors ?? []).map((floor) => ({
      ...floor,
      pallets: (floor.pallets ?? (floor as any).cases ?? []).map((pallet: any, palletIndex: number) => ({ ...pallet, name: String(pallet.name ?? '').replace('باکس', 'پالت') || 'پالت ' + (palletIndex + 1) })),
      goods: floor.goods ?? [],
      rows: (floor.rows ?? []).map((row) => ({
        ...row,
        length: row.length ?? 12, width: row.width ?? 2.4, height: row.height ?? 6,
        racks: (row.racks ?? []).map((rack) => {
          const slots = (rack.slots ?? []).map((slot, slotIndex) => ({
            ...slot, row: slot.row ?? 1, column: slot.column ?? slotIndex + 1,
            goods: (slot.goods ?? []).map((goods) => ({ ...goods, receivedAt: goods.receivedAt ?? new Date(0).toISOString() })),
            allowedProducts: slot.allowedProducts ?? [],
          }));
          if (rack.goods?.length && slots[0]) slots[0].goods.push(...rack.goods.map((goods) => ({ ...goods, receivedAt: goods.receivedAt ?? new Date(0).toISOString() })));
          return { ...rack, capacitySlots: rack.capacitySlots ?? slots.length ?? 12, fifoEnabled: rack.fifoEnabled ?? true, goods: [], slots };
        }),
      })),
    }));
    return { ...warehouse, id: warehouse.id || 'WH-LEGACY-' + (index + 1), name: warehouse.name || 'انبار ' + (index + 1), length: warehouse.length ?? 60, width: warehouse.width ?? 32, height: warehouse.height ?? 8, floors: floors.length ? floors : [this.createFloor(1)] };
  }

  get activeFloor(): WarehouseFloor {
    return this.floors.find((floor) => floor.id === this.activeFloorId) ?? this.floors[0];
  }
  get drawingBox(): { x: number; y: number; width: number; height: number } | null {
    if (!this.pointerStart || !this.drawingCurrent) return null;
    return {
      x: Math.min(this.pointerStart.x, this.drawingCurrent.x),
      y: Math.min(this.pointerStart.y, this.drawingCurrent.y),
      width: Math.abs(this.drawingCurrent.x - this.pointerStart.x),
      height: Math.abs(this.drawingCurrent.y - this.pointerStart.y),
    };
  }
  get selectedRow(): WarehouseRow | null {
    return this.activeFloor?.rows.find((row) => row.id === this.selectedRowId) ?? null;
  }
  get selectedRack(): WarehouseRack | null {
    return this.selectedRow?.racks.find((rack) => rack.id === this.selectedRackId) ?? null;
  }
  get totalSlots(): number {
    return this.floors.reduce((sum, floor) => sum + floor.rows.reduce((a, row) => a + row.racks.reduce((b, rack) => b + rack.slots.length, 0), 0), 0);
  }
  get totalRows(): number { return this.floors.reduce((sum, floor) => sum + floor.rows.length, 0); }
  get totalRacks(): number {
    return this.floors.reduce((sum, floor) => sum + floor.rows.reduce((a, row) => a + row.racks.length, 0), 0);
  }
  get totalStoredGoods(): number {
    return this.floors.reduce((sum, floor) => sum + floor.goods.length
      + floor.pallets.reduce((a, pallet) => a + pallet.goods.length, 0)
      + floor.rows.reduce((a, row) => a + row.racks.reduce((b, rack) => b + rack.goods.length
        + rack.slots.reduce((n, slot) => n + slot.goods.length, 0), 0), 0), 0);
  }
  get restrictedSlots(): number {
    return this.floors.reduce((sum, floor) => sum + floor.rows.reduce((a, row) => a + row.racks.reduce((b, rack) => b + rack.slots.filter((slot) => slot.allowedProducts.length > 0).length, 0), 0), 0);
  }

  addFloor(): void {
    const id = Math.max(0, ...this.floors.map((floor) => floor.id)) + 1;
    this.floors.push(this.createFloor(id));
    this.activeFloorId = id;
    this.selectedRowId = null;
    this.selectedRackId = null;
    this.selectedSlot = null;
    this.save();
    this.notify('طبقه جدید اضافه شد.');
  }
  addPallet(): void {
    const index = this.activeFloor.pallets.length + 1;
    this.activeFloor.pallets.push({ id: this.makeId('PALLET'), name: 'پالت ' + index, x: 110 + ((index - 1) % 5) * 145, y: 500 - Math.floor((index - 1) / 5) * 95, goods: [] });
    this.save();
    this.notify('پالت جدید به کف انبار اضافه شد.');
  }
  openPalletEditor(pallet: WarehousePallet): void {
    if (this.palletMoved) { this.palletMoved = false; return; }
    this.openGoodsEditor('pallet', pallet, pallet.name);
  }
  removePallet(pallet: WarehousePallet): void {
    if (!window.confirm('پالت «' + pallet.name + '» و کالاهای آن حذف شود؟')) return;
    this.activeFloor.pallets = this.activeFloor.pallets.filter((item) => item.id !== pallet.id);
    this.save();
  }
  beginPalletMove(event: PointerEvent, pallet: WarehousePallet): void {
    event.stopPropagation();
    const point = this.mapPoint(event);
    this.movingPallet = pallet.id;
    this.palletMoved = false;
    this.palletDragOffset = { x: point.x - pallet.x, y: point.y - pallet.y };
    (event.currentTarget as SVGElement).setPointerCapture(event.pointerId);
  }
  selectFloor(id: number): void {
    this.activeFloorId = id;
    this.selectedRowId = null;
    this.selectedRackId = null;
    this.selectedSlot = null;
  }
  startDrawing(): void {
    this.drawMode = !this.drawMode;
    this.pointerStart = null;
    this.drawingCurrent = null;
    this.notify(this.drawMode ? 'روی نقشه کلیک کنید و بکشید تا محل ردیف مشخص شود.' : 'حالت رسم ردیف غیرفعال شد.');
  }
  onMapPointerDown(event: PointerEvent): void {
    if (!this.drawMode) return;
    this.pointerStart = this.mapPoint(event);
    this.drawingCurrent = this.pointerStart;
    (event.currentTarget as SVGSVGElement).setPointerCapture(event.pointerId);
  }
  onMapPointerUp(event: PointerEvent): void {
    if (!this.drawMode || !this.pointerStart) return;
    const end = this.mapPoint(event);
    const start = this.pointerStart;
    this.pointerStart = null;
    this.drawingCurrent = null;
    if (Math.hypot(end.x - start.x, end.y - start.y) < 70) {
      this.notify('برای رسم ردیف، مسیر را کمی طولانی‌تر بکشید.');
      return;
    }
    const rowNo = (this.activeFloor?.rows.length ?? 0) + 1;
    const rowId = this.makeId('ROW');
    const racks = Array.from({ length: 4 }, (_, index) => this.createRack(rowNo, index + 1,
      this.clamp(start.x + ((end.x - start.x) * (index + 0.5)) / 4, 45, 955),
      this.clamp(start.y + ((end.y - start.y) * (index + 0.5)) / 4, 45, 555)));
    this.activeFloor.rows.push({ id: rowId, name: 'ردیف ' + rowNo, x1: start.x, y1: start.y, x2: end.x, y2: end.y, length: 12, width: 2.4, height: 6, racks });
    this.selectedRowId = rowId;
    this.selectedRackId = null;
    this.drawMode = false;
    this.save();
    this.notify('ردیف و چهار قفسه اولیه ایجاد شد. قفسه‌ها را می‌توانید جابه‌جا کنید.');
  }
  beginRowMove(event: PointerEvent, row: WarehouseRow): void {
    if (this.drawMode) return;
    event.stopPropagation();
    this.selectRow(row);
    this.movingRow = { rowId: row.id, last: this.mapPoint(event) };
    (event.currentTarget as SVGElement).setPointerCapture(event.pointerId);
  }

  beginRowResize(event: PointerEvent, row: WarehouseRow, end: 1 | 2): void {
    if (this.drawMode) return;
    event.stopPropagation();
    this.selectRow(row);
    this.resizingRow = { rowId: row.id, end };
    (event.currentTarget as SVGElement).setPointerCapture(event.pointerId);
  }

  beginRackMove(event: PointerEvent, row: WarehouseRow, rack: WarehouseRack): void {
    if (this.drawMode) return;
    event.stopPropagation();
    const point = this.mapPoint(event);
    this.movingRack = { rowId: row.id, rackId: rack.id };
    this.rackDragOffset = { x: point.x - rack.x, y: point.y - rack.y };
    (event.currentTarget as SVGElement).setPointerCapture(event.pointerId);
  }
  moveRack(event: PointerEvent): void {
    if (this.drawMode && this.pointerStart) {
      this.drawingCurrent = this.mapPoint(event);
      return;
    }
    if (this.movingPallet) {
      this.palletMoved = true;
      const point = this.mapPoint(event);
      const pallet = this.activeFloor.pallets.find((item) => item.id === this.movingPallet);
      if (pallet) {
        pallet.x = this.clamp(point.x - this.palletDragOffset.x, 45, 955);
        pallet.y = this.clamp(point.y - this.palletDragOffset.y, 35, 565);
      }
      return;
    }
    const resizingRow = this.resizingRow;
    if (resizingRow) {
      const point = this.mapPoint(event);
      const row = this.activeFloor.rows.find((item) => item.id === resizingRow.rowId);
      if (!row) return;
      const old = { x1: row.x1, y1: row.y1, x2: row.x2, y2: row.y2 };
      if (resizingRow.end === 1) {
        row.x1 = this.clamp(point.x, 0, 1000);
        row.y1 = this.clamp(point.y, 0, 600);
      } else {
        row.x2 = this.clamp(point.x, 0, 1000);
        row.y2 = this.clamp(point.y, 0, 600);
      }
      const oldDx = old.x2 - old.x1, oldDy = old.y2 - old.y1;
      const oldLength2 = oldDx * oldDx + oldDy * oldDy;
      if (oldLength2 > 0) {
        row.racks.forEach((rack) => {
          const t = this.clamp(((rack.x - old.x1) * oldDx + (rack.y - old.y1) * oldDy) / oldLength2, 0, 1);
          rack.x = this.clamp(row.x1 + (row.x2 - row.x1) * t, 35, 965);
          rack.y = this.clamp(row.y1 + (row.y2 - row.y1) * t, 35, 565);
        });
      }
      return;
    }
    const movingRow = this.movingRow;
    if (movingRow) {
      const point = this.mapPoint(event);
      const dx = point.x - movingRow.last.x;
      const dy = point.y - movingRow.last.y;
      const row = this.activeFloor.rows.find((item) => item.id === movingRow.rowId);
      if (!row) return;
      const minX = Math.min(row.x1, row.x2), maxX = Math.max(row.x1, row.x2);
      const minY = Math.min(row.y1, row.y2), maxY = Math.max(row.y1, row.y2);
      const safeDx = this.clamp(dx, -minX, 1000 - maxX);
      const safeDy = this.clamp(dy, -minY, 600 - maxY);
      row.x1 += safeDx; row.x2 += safeDx;
      row.y1 += safeDy; row.y2 += safeDy;
      row.racks.forEach((rack) => {
        rack.x = this.clamp(rack.x + safeDx, 35, 965);
        rack.y = this.clamp(rack.y + safeDy, 35, 565);
      });
      movingRow.last = point;
      return;
    }
    if (!this.movingRack) return;
    const point = this.mapPoint(event);
    const row = this.activeFloor.rows.find((item) => item.id === this.movingRack?.rowId);
    const rack = row?.racks.find((item) => item.id === this.movingRack?.rackId);
    if (!rack) return;
    rack.x = this.clamp(point.x - this.rackDragOffset.x, 35, 965);
    rack.y = this.clamp(point.y - this.rackDragOffset.y, 35, 565);
  }
  endRackMove(): void {
    if (!this.movingRack && !this.movingRow && !this.resizingRow && !this.movingPallet) return;
    this.movingRack = null;
    this.movingRow = null;
    this.resizingRow = null;
    this.movingPallet = null;
    this.save();
  }
  deleteRow(row: WarehouseRow): void {
    if (!window.confirm('آیا از حذف «' + row.name + '» و تمام قفسه‌ها و کالاهای مجاز آن مطمئن هستید؟')) return;
    this.activeFloor.rows = this.activeFloor.rows.filter((item) => item.id !== row.id);
    if (this.selectedRowId === row.id) {
      this.selectedRowId = null;
      this.selectedRackId = null;
      this.selectedSlot = null;
    }
    this.save();
    this.notify('ردیف و تمام قفسه‌های آن حذف شد.');
  }

  selectRow(row: WarehouseRow): void {
    this.selectedRowId = row.id;
    this.selectedRackId = null;
    this.selectedSlot = null;
  }
  selectRack(row: WarehouseRow, rack: WarehouseRack): void {
    this.selectedRowId = row.id;
    this.selectedRackId = rack.id;
    this.selectedSlot = null;
  }
  updateRowDimensions(row: WarehouseRow): void {
    row.length = Math.max(0.1, Number(row.length) || 0.1);
    row.width = Math.max(0.1, Number(row.width) || 0.1);
    row.height = Math.max(0.1, Number(row.height) || 0.1);
    this.save();
  }
  openGoodsEditor(type: GoodsTarget['type'], entity: WarehouseFloor | WarehousePallet | WarehouseRack | WarehouseSlot, label: string, parentRack?: WarehouseRack): void {
    const rack = type === 'rack' ? entity as WarehouseRack : parentRack;
    this.goodsTarget = { type, id: entity === this.activeFloor ? 'FLOOR-' + this.activeFloor.id : String(entity.id), label, goods: type === 'rack' && rack ? (rack.slots[0]?.goods ?? []) : entity.goods, rack };
    this.rackCellId = type === 'slot' ? String(entity.id) : (rack?.slots[0]?.id ?? ''); 
    this.productSearch = '';
    this.productResults = [];
    this.batchSelectedProducts = [];
    this.goodsQuantity = null;
    this.goodsWeight = null;
    this.goodsPackagingType = '';
  }
  closeGoodsEditor(): void {
    this.goodsTarget = null;
    this.productSearch = '';
    this.productResults = [];
    this.batchSelectedProducts = [];
  }
  get selectedRackCell(): WarehouseSlot | undefined { return this.goodsTarget?.rack?.slots.find((slot) => slot.id === this.rackCellId); }
  selectRackCell(slotId: string): void {
    this.rackCellId = slotId;
    const slot = this.goodsTarget?.rack?.slots.find((item) => item.id === slotId);
    if (slot && this.goodsTarget) this.goodsTarget.goods = slot.goods;
  }
  fifoGoods(goods: StoredGoods[]): StoredGoods[] {
    return [...goods].sort((a, b) => (a.receivedAt ?? '').localeCompare(b.receivedAt ?? ''));
  }
  isNextFifoGoods(goods: StoredGoods, rack: WarehouseRack): boolean {
    const oldest = rack.slots.flatMap((slot) => slot.goods).filter((item) => !!item.receivedAt)
      .sort((a, b) => (a.receivedAt ?? '').localeCompare(b.receivedAt ?? ''))[0];
    return oldest?.id === goods.id;
  }
  rackBarcode(rack: WarehouseRack): string { return 'RACK-' + rack.id; }
  rackBarcodeBars(rack: WarehouseRack) { return code39Bars(this.rackBarcode(rack), 0.65); }
  rackBarcodeWidth(rack: WarehouseRack): number { return barcodeWidth(this.rackBarcodeBars(rack)); }
  productBarcode(goods: StoredGoods, rack?: WarehouseRack): string {
    return productLocationBarcode(goods.code, rack?.id ?? 'NO-RACK');
  }
  productBarcodeBars(goods: StoredGoods, rack?: WarehouseRack) {
    return code39Bars(this.productBarcode(goods, rack), 0.65);
  }
  productBarcodeWidth(goods: StoredGoods, rack?: WarehouseRack): number {
    return barcodeWidth(this.productBarcodeBars(goods, rack));
  }
  occupiedRackSlots(rack: WarehouseRack): number { return rack.slots.filter((slot) => slot.goods.length > 0).length; }
  updateRackCapacity(rack: WarehouseRack, value: number): void {
    const nextCapacity = this.clamp(Math.floor(Number(value) || 1), 1, 48);
    const currentSlots = [...rack.slots];

    if (nextCapacity < currentSlots.length) {
      const removedSlots = currentSlots.slice(nextCapacity);
      const remainingSlots = currentSlots.slice(0, nextCapacity);
      const destination = remainingSlots[remainingSlots.length - 1];

      // Preserve stock and allowed-product rules when reducing the number of boxes.
      for (const removed of removedSlots) {
        destination.goods.push(...removed.goods);
        for (const product of removed.allowedProducts) {
          if (!destination.allowedProducts.some((item) => item.code === product.code)) {
            destination.allowedProducts.push(product);
          }
        }
      }
      rack.slots = remainingSlots;
    } else if (nextCapacity > currentSlots.length) {
      for (let index = currentSlots.length; index < nextCapacity; index++) {
        rack.slots.push(this.createRackSlot(rack.id, index));
      }
    }

    rack.capacitySlots = nextCapacity;
    this.save();
  }
  slotLocation(row: WarehouseRow, rack: WarehouseRack, slot: WarehouseSlot): string {
    return this.warehouseName + ' / ' + this.activeFloor.name + ' / ' + row.name + ' / ' + rack.name + ' / سطر ' + slot.row + ' / ستون ' + slot.column;
  }
  toggleBatchProduct(product: ProductOption): void {
    const exists = this.batchSelectedProducts.some((item) => item.code === product.code);
    this.batchSelectedProducts = exists
      ? this.batchSelectedProducts.filter((item) => item.code !== product.code)
      : [...this.batchSelectedProducts, product];
  }
  isBatchSelected(product: ProductOption): boolean {
    return this.batchSelectedProducts.some((item) => item.code === product.code);
  }
  addBatchGoods(): void {
    if (!this.goodsTarget || !this.batchSelectedProducts.length) return;
    const quantity = this.goodsTarget.type !== 'slot' && this.goodsQuantity && this.goodsQuantity > 0 ? this.goodsQuantity : undefined;
    const weight = this.goodsWeight !== null && Number(this.goodsWeight) > 0 ? Number(this.goodsWeight) : undefined;
    const packagingType = this.goodsPackagingType.trim() || undefined;
    const batchId = this.makeId('BATCH');
    const destination = this.goodsTarget.type === 'rack'
      ? this.goodsTarget.rack?.slots.find((slot) => slot.id === this.rackCellId)
      : this.goodsTarget;
    if (!destination) { this.notify('ابتدا خانه مقصد در قفسه را انتخاب کنید.'); return; }
    const rack = this.goodsTarget.rack;
    if (rack && destination.goods.length === 0 && this.occupiedRackSlots(rack) >= rack.capacitySlots) {
      this.notify('ظرفیت قفسه تکمیل است؛ ابتدا یک موقعیت را خالی کنید یا ظرفیت را افزایش دهید.');
      return;
    }
    for (const product of this.batchSelectedProducts) {
      const current = destination.goods.find((item) => item.code === product.code);
      if (current) {
        if (quantity) current.quantity = (current.quantity ?? 0) + quantity;
        if (weight !== undefined) current.weight = weight;
        if (packagingType) current.packagingType = packagingType;
      } else destination.goods.push({ ...product, id: this.makeId('GOOD'), receivedAt: new Date().toISOString(), ...(weight !== undefined ? { weight } : {}), ...(packagingType ? { packagingType } : {}), batchId });
    }
    const count = this.batchSelectedProducts.length;
    this.save();
    this.batchSelectedProducts = [];
    this.notify(count + ' قلم به ' + (this.goodsTarget.type === 'rack' ? this.goodsTarget.rack?.name : this.goodsTarget.label) + ' اضافه شد.');
  }
  removeStoredGoods(goodsId: string): void {
    if (!this.goodsTarget) return;
    const index = this.goodsTarget.goods.findIndex((item) => item.id === goodsId);
    if (index >= 0) this.goodsTarget.goods.splice(index, 1);
    this.save();
  }
  openSlot(slot: WarehouseSlot): void {
    this.selectedSlot = slot;
    this.productSearch = '';
    this.productResults = [];
  }
  closeSlotEditor(): void {
    this.selectedSlot = null;
    this.productSearch = '';
    this.productResults = [];
  }
  searchProducts(query: string): void {
    this.productSearch = query;
    if (!query.trim()) { this.productResults = []; return; }
    this.productTree.search(query).subscribe((hits: CodingSearchHit[]) => {
      this.productResults = hits.filter((hit) => hit.level === 'commodity')
        .map((hit) => ({ code: hit.item.code, name: hit.item.name }));
    });
  }
  addAllowedProduct(product: ProductOption): void {
    if (!this.selectedSlot || this.isProductAllowed(product)) return;
    this.selectedSlot.allowedProducts.push(product);
    this.save();
  }
  removeAllowedProduct(product: ProductOption): void {
    if (!this.selectedSlot) return;
    this.selectedSlot.allowedProducts = this.selectedSlot.allowedProducts.filter((item) => item.code !== product.code);
    this.save();
  }
  isProductAllowed(product: ProductOption): boolean {
    return !!this.selectedSlot?.allowedProducts.some((item) => item.code === product.code);
  }
  changeZoom(delta: number): void { this.zoom = this.clamp(this.zoom + delta, 0.7, 1.4); }
  save(): void {
    const active = this.activeWarehouse;
    if (!active) return;
    active.name = this.warehouseName.trim() || 'انبار بدون نام';
    active.length = Number(this.dimensions.length) || 1;
    active.width = Number(this.dimensions.width) || 1;
    active.height = Number(this.dimensions.height) || 1;
    active.floors = this.floors;
    this.persistWarehouses();
  }
  private persistWarehouses(): void {
    localStorage.setItem(this.storageKey, JSON.stringify(this.warehouses));
  }
  private createFloor(id: number): WarehouseFloor { return { id, name: 'طبقه ' + id, rows: [], pallets: [], goods: [] }; }
  private createRack(row: number, index: number, x: number, y: number): WarehouseRack {
    const warehousePrefix = this.activeWarehouseId ? this.activeWarehouseId.slice(-6) + '-' : '';
    const rackId = warehousePrefix + 'R' + String(row).padStart(2, '0') + '-S' + String(index).padStart(2, '0');
    return { id: rackId, name: 'قفسه ' + index, x, y, goods: [], capacitySlots: 12, fifoEnabled: true, slots: Array.from({ length: 12 }, (_, i) => this.createRackSlot(rackId, i)) };
  }
  private createRackSlot(rackId: string, index: number): WarehouseSlot {
    const row = Math.floor(index / 4) + 1;
    const column = index % 4 + 1;
    return { id: rackId + '-R' + row + '-C' + column, level: index + 1, row, column, allowedProducts: [], goods: [] };
  }
  private mapPoint(event: PointerEvent): { x: number; y: number } {
    const target = event.currentTarget as Element;
    const svg = target instanceof SVGSVGElement ? target : target.closest('svg') as SVGSVGElement;
    const rect = svg.getBoundingClientRect();
    return { x: ((event.clientX - rect.left) / rect.width) * 1000, y: ((event.clientY - rect.top) / rect.height) * 600 };
  }
  private readSaved(): WarehouseMap | WarehouseMap[] | null {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (raw) return JSON.parse(raw) as WarehouseMap | WarehouseMap[];
      // Migrate data saved by the previous single-warehouse version.
      const legacy = localStorage.getItem('wms-warehouse-location-editor-v2');
      return legacy ? JSON.parse(legacy) as WarehouseMap : null;
    } catch { return null; }
  }
  private makeId(prefix: string): string { return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7); }
  private clamp(value: number, min: number, max: number): number { return Math.max(min, Math.min(max, value)); }
  private notify(message: string): void { this.toast = message; window.setTimeout(() => (this.toast = ''), 2400); }
}
