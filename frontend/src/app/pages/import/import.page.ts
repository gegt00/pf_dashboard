import { Component, signal, inject } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatChipsModule } from '@angular/material/chips';
import { NgClass, DatePipe } from '@angular/common';
import { ImportService } from '../../core/services/import.service';
import { ImportRun } from '../../core/models/import-run.model';
import { ReferenceDataService } from '../../core/services/reference-data.service';

@Component({
  selector: 'app-import-page',
  standalone: true,
  imports: [
    MatCardModule, MatButtonModule, MatIconModule,
    MatProgressBarModule, MatChipsModule, NgClass, DatePipe,
  ],
  styles: [`
    .drag-over { background: #e3f2fd !important; border-color: #1565c0 !important; }
    mat-chip.status-done       { background: #c8e6c9; }
    mat-chip.status-processing { background: #fff9c4; }
    mat-chip.status-failed     { background: #ffcdd2; }

    .danger-zone {
      margin-top: 40px; border: 1px solid #ffcdd2;
      border-radius: 8px; padding: 20px 24px;
      background: #fff8f8;
    }
    .confirm-box {
      margin-top: 14px; padding: 14px 16px;
      background: #fff3e0; border: 1px solid #ffcc80;
      border-radius: 6px; display: flex; gap: 12px; align-items: center;
      flex-wrap: wrap;
    }
  `],
  template: `
    <div class="page-container">
      <h2>Importa CSV Cashew</h2>

      <!-- Dropzone -->
      <mat-card
        [ngClass]="{ 'drag-over': isDragging() }"
        (dragover)="$event.preventDefault(); isDragging.set(true)"
        (dragleave)="isDragging.set(false)"
        (drop)="onDrop($event)"
        style="border:2px dashed #90caf9;cursor:pointer;text-align:center;padding:40px"
        (click)="fileInput.click()">
        <mat-icon style="font-size:48px;width:48px;height:48px;color:#1565c0">cloud_upload</mat-icon>
        <p style="font-size:16px;margin:12px 0 4px">Trascina qui i file CSV oppure clicca per selezionarli</p>
        <p style="color:#888;font-size:13px">Supporta più file contemporaneamente</p>
        <input #fileInput type="file" accept=".csv" multiple hidden (change)="onFileSelect($event)">
      </mat-card>

      <!-- Active uploads -->
      @for (run of activeRuns(); track run.id) {
        <mat-card style="margin-top:16px">
          <mat-card-content style="padding:16px">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
              <strong>{{ run.filename }}</strong>
              <mat-chip [class]="'status-' + run.status">{{ run.status }}</mat-chip>
            </div>
            @if (run.status === 'processing') {
              <mat-progress-bar mode="indeterminate"/>
            } @else {
              <div style="display:flex;gap:24px;font-size:14px">
                <span style="color:#2e7d32">Inserite: <strong>{{ run.rows_inserted }}</strong></span>
                <span style="color:#f57c00">Duplicate: <strong>{{ run.rows_skipped }}</strong></span>
                <span style="color:#c62828">Errori: <strong>{{ run.rows_errored }}</strong></span>
                <span>Totale: <strong>{{ run.rows_total }}</strong></span>
              </div>
            }
          </mat-card-content>
        </mat-card>
      }

      <!-- History -->
      @if (history().length > 0) {
        <h3>Importazioni precedenti</h3>
        @for (run of history(); track run.id) {
          <mat-card style="margin-bottom:8px">
            <mat-card-content style="padding:12px 16px">
              <div style="display:flex;justify-content:space-between;align-items:center">
                <div>
                  <strong>{{ run.filename }}</strong>
                  <span style="color:#888;font-size:12px;margin-left:12px">{{ run.started_at | date:'dd/MM/yyyy HH:mm' }}</span>
                </div>
                <div style="font-size:13px;display:flex;gap:16px">
                  <span style="color:#2e7d32">+{{ run.rows_inserted }}</span>
                  <span style="color:#f57c00">~{{ run.rows_skipped }}</span>
                  @if (run.rows_errored > 0) {
                    <span style="color:#c62828">!{{ run.rows_errored }}</span>
                  }
                </div>
              </div>
            </mat-card-content>
          </mat-card>
        }
      }

      <!-- Danger zone -->
      <div class="danger-zone">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px">
          <mat-icon style="color:#c62828">warning</mat-icon>
          <strong style="font-size:15px;color:#c62828">Zona pericolosa</strong>
        </div>
        <p style="margin:0 0 12px;font-size:14px;color:#555">
          Elimina tutte le transazioni importate e la cronologia degli import.
          <strong>Conti, categorie e piani di pianificazione vengono mantenuti.</strong>
        </p>

        @if (!confirmDelete()) {
          <button mat-stroked-button color="warn" (click)="confirmDelete.set(true)" [disabled]="deleting()">
            <mat-icon>delete_sweep</mat-icon> Elimina tutti i dati importati
          </button>
        } @else {
          <div class="confirm-box">
            <mat-icon style="color:#e65100">error_outline</mat-icon>
            <span style="flex:1;font-size:14px">
              Questa operazione è <strong>irreversibile</strong>. Tutte le transazioni verranno cancellate.
            </span>
            <button mat-raised-button color="warn" (click)="deleteAll()" [disabled]="deleting()">
              <mat-icon>delete_forever</mat-icon>
              {{ deleting() ? 'Eliminazione...' : 'Confermo, elimina tutto' }}
            </button>
            <button mat-stroked-button (click)="confirmDelete.set(false)" [disabled]="deleting()">
              Annulla
            </button>
          </div>
        }

        @if (deleteResult()) {
          <p style="margin-top:12px;color:#2e7d32;font-size:13px">
            <mat-icon style="vertical-align:middle;font-size:16px">check_circle</mat-icon>
            Eliminati {{ deleteResult()!.transactions_deleted }} transazioni e {{ deleteResult()!.runs_deleted }} import.
          </p>
        }
      </div>
    </div>
  `,
})
export class ImportPage {
  private svc = inject(ImportService);
  private ref = inject(ReferenceDataService);

  isDragging    = signal(false);
  activeRuns    = signal<ImportRun[]>([]);
  history       = signal<ImportRun[]>([]);
  confirmDelete = signal(false);
  deleting      = signal(false);
  deleteResult  = signal<{ transactions_deleted: number; runs_deleted: number } | null>(null);

  constructor() {
    this.loadHistory();
  }

  loadHistory() {
    this.svc.listRuns().subscribe(r => this.history.set(r.items));
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    this.isDragging.set(false);
    const files = Array.from(event.dataTransfer?.files ?? []).filter(f => f.name.endsWith('.csv'));
    if (files.length) this.upload(files);
  }

  onFileSelect(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    if (files.length) this.upload(files);
    input.value = '';
  }

  upload(files: File[]) {
    this.svc.upload(files).subscribe(runs => {
      runs.forEach(run => {
        this.activeRuns.update(prev => [...prev, run]);
        this.svc.pollRun(run.id).subscribe({
          next: updated => {
            this.activeRuns.update(prev => prev.map(r => r.id === updated.id ? updated : r));
            if (updated.status !== 'processing') {
              this.ref.reload();
              this.loadHistory();
              this.deleteResult.set(null);
            }
          },
        });
      });
    });
  }

  deleteAll() {
    this.deleting.set(true);
    this.svc.deleteAll().subscribe({
      next: result => {
        this.deleteResult.set(result);
        this.history.set([]);
        this.activeRuns.set([]);
        this.confirmDelete.set(false);
        this.deleting.set(false);
        this.ref.reload();
      },
      error: () => this.deleting.set(false),
    });
  }
}
