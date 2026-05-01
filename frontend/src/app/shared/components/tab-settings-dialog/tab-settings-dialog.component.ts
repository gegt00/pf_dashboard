import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import {
  CdkDrag, CdkDropList, CdkDragHandle,
  CdkDragDrop, moveItemInArray,
} from '@angular/cdk/drag-drop';

export interface NavItem {
  id: string;
  label: string;
  icon: string;
  path: string;
}

@Component({
  selector: 'app-tab-settings-dialog',
  standalone: true,
  imports: [
    MatDialogModule, MatButtonModule, MatIconModule,
    CdkDrag, CdkDropList, CdkDragHandle,
  ],
  styles: [`
    .drag-list  { min-height: 48px; }
    .drag-item  {
      display: flex; align-items: center; gap: 10px;
      padding: 10px 12px; background: white;
      border: 1px solid #e0e0e0; border-radius: 6px;
      margin-bottom: 6px; cursor: default;
      box-shadow: 0 1px 2px rgba(0,0,0,.06);
    }
    .drag-item:hover { background: #f5f5f5; }
    .drag-handle { cursor: grab; color: #bbb; }
    .drag-handle:active { cursor: grabbing; }
    .cdk-drag-preview  {
      box-shadow: 0 6px 20px rgba(0,0,0,.18);
      border-radius: 6px;
    }
    .cdk-drag-placeholder { opacity: 0.3; }
    .cdk-drag-animating    { transition: transform 200ms cubic-bezier(0,0,0.2,1); }
    .drag-list.cdk-drop-list-dragging .drag-item:not(.cdk-drag-placeholder) {
      transition: transform 200ms cubic-bezier(0,0,0.2,1);
    }
  `],
  template: `
    <h2 mat-dialog-title style="display:flex;align-items:center;gap:8px">
      <mat-icon>tune</mat-icon> Ordine schede
    </h2>
    <mat-dialog-content style="min-width:320px;padding-top:8px">
      <p style="color:#666;font-size:13px;margin-bottom:12px">
        Trascina le schede per cambiarne l'ordine nella barra di navigazione.
      </p>
      <div cdkDropList class="drag-list" (cdkDropListDropped)="drop($event)">
        @for (item of items; track item.id) {
          <div cdkDrag class="drag-item">
            <mat-icon cdkDragHandle class="drag-handle">drag_indicator</mat-icon>
            <mat-icon style="font-size:18px;width:18px;height:18px;color:#555">{{ item.icon }}</mat-icon>
            <span style="flex:1">{{ item.label }}</span>
          </div>
        }
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Annulla</button>
      <button mat-raised-button color="primary" (click)="confirm()">Salva ordine</button>
    </mat-dialog-actions>
  `,
})
export class TabSettingsDialogComponent {
  private dialogRef = inject(MatDialogRef<TabSettingsDialogComponent>);
  private data      = inject<{ items: NavItem[] }>(MAT_DIALOG_DATA);

  items: NavItem[] = [...this.data.items];

  drop(event: CdkDragDrop<NavItem[]>) {
    moveItemInArray(this.items, event.previousIndex, event.currentIndex);
  }

  confirm() {
    this.dialogRef.close(this.items);
  }
}
