import { Component, OnInit, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import {
  CHILD_LEVEL,
  CHILD_LABELS,
  CodingItem,
  CodingLevel,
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
  imports: [NgTemplateOutlet, ItemFormComponent],
  templateUrl: './product-tree.component.html',
  styleUrl: './product-tree.component.scss',
})
export class ProductTreeComponent implements OnInit {
  private readonly treeService = inject(ProductTreeMockService);

  roots: TreeNodeView[] = [];
  selected: TreeNodeView | null = null;
  panel: PanelMode = 'idle';
  formLevel: CodingLevel = 'segment';
  formParent: string | null = null;
  loadingRoots = true;
  toast: string | null = null;
  pendingDelete: TreeNodeView | null = null;
  busy = false;

  labelOf(level: CodingLevel): string {
    return LEVEL_LABELS[level];
  }

  childLabelOf(level: CodingLevel): string | null {
    return CHILD_LABELS[level];
  }

  ngOnInit(): void {
    this.reloadRoots();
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
    const childLevel = CHILD_LEVEL[node.level];
    if (!childLevel) return;
    node.loading = true;
    this.treeService.getChildren(childLevel, node.code).subscribe((items) => {
      node.children = items.map((item) => this.toNode(item, childLevel, node.code));
      node.childrenLoaded = true;
      node.loading = false;
      if (this.selected) {
        const fresh = this.findNode(this.roots, this.selected.code);
        if (fresh) this.selected = fresh;
      }
    });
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
    for (const node of nodes) {
      if (node.code === code) return node;
      const nested = this.findNode(node.children, code);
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
