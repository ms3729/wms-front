import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgTemplateOutlet } from '@angular/common';
import { Observable, Subject, lastValueFrom, of, tap } from 'rxjs';
import {
  CHILD_LEVEL,
  CHILD_LABELS,
  CodingItem,
  CodingLevel,
  CodingSearchHit,
  LEVEL_LABELS,
  TreeNodeView,
  hasAmountFields,
} from '../../core/models/coding.models';
import { ProductTreeMockService } from '../../core/services/product-tree.mock.service';
import { ItemFormComponent } from './components/item-form.component';

type PanelMode = 'idle' | 'create' | 'edit';

@Component({
  selector: 'app-product-tree',
  standalone: true,
  imports: [NgTemplateOutlet, ItemFormComponent, FormsModule],
  templateUrl: './product-tree.component.html',
  styleUrl: './product-tree.component.scss',
})
export class ProductTreeComponent implements OnInit, OnDestroy {
  private readonly treeService = inject(ProductTreeMockService);
  private readonly destroy$ = new Subject<void>();
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  roots: TreeNodeView[] = [];
  selected: TreeNodeView | null = null;
  panel: PanelMode = 'idle';
  formLevel: CodingLevel = 'segment';
  formParent: string | null = null;
  loadingRoots = true;
  toast: string | null = null;
  pendingDelete: TreeNodeView | null = null;
  busy = false;
  searchQuery = '';
  searchHits: CodingSearchHit[] = [];
  searching = false;
  locating = false;

  labelOf(level: CodingLevel): string {
    return LEVEL_LABELS[level];
  }

  childLabelOf(level: CodingLevel): string | null {
    return CHILD_LABELS[level];
  }

  ngOnInit(): void {
    this.reloadRoots();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    if (this.searchTimer) clearTimeout(this.searchTimer);
  }

  onSearchInput(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    const query = this.searchQuery.trim();
    if (!query) {
      this.searchHits = [];
      this.searching = false;
      return;
    }
    this.searching = true;
    this.searchTimer = setTimeout(() => this.runSearch(query), 180);
  }

  runSearch(query = this.searchQuery.trim()): void {
    if (!query) {
      this.searchHits = [];
      this.searching = false;
      return;
    }
    this.searching = true;
    this.treeService.search(query).subscribe((hits) => {
      this.searchHits = hits.slice(0, 12);
      this.searching = false;
      if (this.searchHits.length === 1) {
        this.goToHit(this.searchHits[0]);
      } else if (this.searchHits.length > 0) {
        this.goToHit(this.searchHits[0]);
      } else {
        this.notify('موردی یافت نشد.');
      }
    });
  }

  async goToHit(hit: CodingSearchHit): Promise<void> {
    this.locating = true;
    try {
      const path = await lastValueFrom(this.treeService.pathTo(hit.level, hit.item.code));
      let current: TreeNodeView | null = null;
      for (let i = 0; i < path.length; i++) {
        const step = path[i];
        const node = this.findNodeAtLevel(this.roots, step.code, step.level);
        if (!node) break;
        current = node;
        const isLast = i === path.length - 1;
        if (!isLast && this.canAddChild(node)) {
          node.expanded = true;
          if (!node.childrenLoaded) {
            await lastValueFrom(this.loadChildren$(node));
          }
        }
      }
      if (current) {
        this.select(current);
        setTimeout(() => {
          document
            .querySelector<HTMLElement>(`.row.active`)
            ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }, 40);
      } else {
        this.notify('نود در درخت پیدا نشد.');
      }
    } finally {
      this.locating = false;
    }
  }

  toggle(node: TreeNodeView, event?: Event): void {
    event?.stopPropagation();
    if (CHILD_LEVEL[node.level] === null) return;
    if (node.expanded) {
      node.expanded = false;
      return;
    }
    node.expanded = true;
    if (!node.childrenLoaded) {
      this.loadChildren(node);
    }
  }

  select(node: TreeNodeView): void {
    this.selected = node;
    this.panel = 'idle';
  }

  startCreate(parent: TreeNodeView | null): void {
    if (parent) {
      const child = CHILD_LEVEL[parent.level];
      if (!child) return;
      this.formLevel = child;
      this.formParent = parent.code;
      if (!parent.expanded) {
        parent.expanded = true;
        if (!parent.childrenLoaded) this.loadChildren(parent);
      }
    } else {
      this.formLevel = 'segment';
      this.formParent = null;
    }
    this.panel = 'create';
  }

  startEdit(node: TreeNodeView): void {
    this.selected = node;
    this.formLevel = node.level;
    this.formParent = node.parentCode;
    this.panel = 'edit';
  }

  askDelete(node: TreeNodeView, event?: Event): void {
    event?.stopPropagation();
    this.pendingDelete = node;
  }

  confirmDelete(): void {
    const node = this.pendingDelete;
    if (!node) return;
    this.busy = true;
    this.treeService.delete(node.level, node.code).subscribe({
      next: () => {
        this.removeNode(node);
        this.pendingDelete = null;
        this.busy = false;
        this.notify('آیتم حذف شد.');
        if (this.selected?.code === node.code) {
          this.selected = null;
          this.panel = 'idle';
        }
      },
      error: (err: Error) => {
        this.busy = false;
        this.notify(err.message);
      },
    });
  }

  onSaved(): void {
    const parentCode = this.formParent;
    const level = this.formLevel;
    this.panel = 'idle';
    this.notify('با موفقیت ذخیره شد.');

    if (level === 'segment' || !parentCode) {
      this.reloadRoots();
      return;
    }
    const parent = this.findNode(this.roots, parentCode);
    if (parent) {
      parent.childrenLoaded = false;
      parent.expanded = true;
      this.loadChildren(parent);
    }
  }

  amountOf(node: TreeNodeView): { min: number; max: number; initial: number; unit: string } | null {
    if (!hasAmountFields(node.level)) return null;
    const data = node.data as { minAmount: number; maxAmount: number; initialAmount: number; measurementUnitCode: string };
    return { min: data.minAmount, max: data.maxAmount, initial: data.initialAmount, unit: data.measurementUnitCode };
  }

  canAddChild(node: TreeNodeView): boolean {
    return CHILD_LEVEL[node.level] !== null;
  }

  private reloadRoots(): void {
    this.loadingRoots = true;
    this.treeService.getSegments().subscribe((segments) => {
      this.roots = segments.map((s) => this.toNode(s, 'segment', null));
      this.loadingRoots = false;
    });
  }

  private loadChildren(node: TreeNodeView): void {
    this.loadChildren$(node).subscribe();
  }

  private loadChildren$(node: TreeNodeView): Observable<unknown> {
    const childLevel = CHILD_LEVEL[node.level];
    if (!childLevel) return of(void 0);
    node.loading = true;
    return this.treeService.getChildren(childLevel, node.code).pipe(
      tap((items) => {
        node.children = items.map((item) => this.toNode(item, childLevel, node.code));
        node.childrenLoaded = true;
        node.loading = false;
        if (this.selected) {
          const fresh = this.findNodeAtLevel(this.roots, this.selected.code, this.selected.level);
          if (fresh) this.selected = fresh;
        }
      }),
    );
  }

  private toNode(item: CodingItem, level: CodingLevel, parentCode: string | null): TreeNodeView {
    return {
      level,
      code: item.code,
      name: item.name,
      parentCode,
      data: item,
      children: [],
      childrenLoaded: level === 'sequence',
      expanded: false,
      loading: false,
    };
  }

  private findNode(nodes: TreeNodeView[], code: string): TreeNodeView | null {
    return this.findNodeAtLevel(nodes, code);
  }

  private findNodeAtLevel(nodes: TreeNodeView[], code: string, level?: CodingLevel): TreeNodeView | null {
    for (const node of nodes) {
      if (node.code === code && (!level || node.level === level)) return node;
      const nested = this.findNodeAtLevel(node.children, code, level);
      if (nested) return nested;
    }
    return null;
  }

  private removeNode(target: TreeNodeView): void {
    const prune = (list: TreeNodeView[]): TreeNodeView[] =>
      list.filter((n) => n.code !== target.code).map((n) => ({ ...n, children: prune(n.children) }));
    this.roots = prune(this.roots);
  }

  private notify(message: string): void {
    this.toast = message;
    setTimeout(() => (this.toast = null), 2400);
  }
}
