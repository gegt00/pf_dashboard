import { Component, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CurrencyPipe } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner/loading-spinner.component';
import { BudgetPlanService } from '../../core/services/budget-plan.service';
import { ReferenceDataService } from '../../core/services/reference-data.service';

type SortCol = 'category_name' | 'amount' | 'actual' | 'diff' | 'note';

interface EditLine {
  category_id: number;
  category_name: string;
  color: string | null;
  amount: number;
  actual: number;
  note: string;
}

@Component({
  selector: 'app-planning-page',
  standalone: true,
  imports: [
    FormsModule,
    MatCardModule, MatButtonModule, MatIconModule,
    MatFormFieldModule, MatInputModule, MatTooltipModule,
    CurrencyPipe, LoadingSpinnerComponent,
  ],
  styles: [`
    .page-container { padding: 24px; max-width: 960px; margin: 0 auto; padding-bottom: 72px; }

    .month-picker { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; margin-bottom: 24px; }
    .year-sel { font-size: 15px; padding: 6px 10px; border: 1px solid #ccc; border-radius: 4px; }
    .month-btn {
      min-width: 0; padding: 0 10px; height: 34px; font-size: 13px;
      border: 1px solid #ccc; border-radius: 4px; background: white; cursor: pointer;
    }
    .month-btn.active { background: #3f51b5; color: white; border-color: #3f51b5; }

    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    th {
      text-align: left; padding: 10px 12px; border-bottom: 2px solid #e0e0e0;
      color: #666; font-weight: 600; user-select: none;
    }
    th.sortable { cursor: pointer; white-space: nowrap; }
    th.sortable:hover { color: #3f51b5; }
    th .sort-icon { font-size: 14px; vertical-align: middle; margin-left: 2px; opacity: 0.5; }
    th .sort-icon.active { opacity: 1; color: #3f51b5; }

    td { padding: 6px 12px; border-bottom: 1px solid #f0f0f0; vertical-align: middle; }
    tr.total-row td {
      border-top: 2px solid #e0e0e0; font-weight: 700;
      background: #fafafa; font-size: 16px; padding: 12px 12px;
    }
    .right { text-align: right; }

    .color-dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 6px; }
    .amount-input { width: 110px; }
    .note-input  { width: 200px; }

    .diff-pos  { color: #2e7d32; font-weight: 500; }
    .diff-neg  { color: #c62828; font-weight: 500; }
    .diff-zero { color: #888; }

    .actions { display: flex; gap: 12px; align-items: center; margin-top: 20px; flex-wrap: wrap; }
    .dirty-badge { font-size: 12px; color: #f57c00; font-style: italic; }

    .copy-banner {
      display: flex; align-items: center; gap: 10px;
      background: #e8f5e9; border: 1px solid #a5d6a7;
      border-radius: 6px; padding: 10px 16px; margin-bottom: 16px;
      font-size: 13px; color: #2e7d32;
    }

    .totals-bar {
      position: fixed; bottom: 0; left: 0; right: 0; z-index: 200;
      display: flex; align-items: center; gap: 32px;
      padding: 14px 32px;
      background: white;
      border-top: 2px solid #e0e0e0;
      box-shadow: 0 -4px 16px rgba(0,0,0,0.10);
      font-size: 16px; font-weight: 700;
    }
    .totals-bar .lbl { font-weight: 400; font-size: 13px; color: #888; margin-right: 4px; }
  `],
  template: `
    <div class="page-container">
      <h2 style="margin-bottom:4px">Pianificazione mensile</h2>
      <p style="color:#666;margin-bottom:20px;font-size:14px">
        Imposta un budget per categoria. I dati vengono salvati e confrontati con le spese effettive.
      </p>

      <!-- Month/Year picker -->
      <div class="month-picker">
        <select class="year-sel" [ngModel]="selectedYear()" (ngModelChange)="selectedYear.set(+$event)">
          @for (y of years; track y) { <option [value]="y">{{ y }}</option> }
        </select>

        @for (m of monthNames; track $index) {
          <button class="month-btn"
            [class.active]="selectedMonth() === $index + 1"
            (click)="selectedMonth.set($index + 1)">
            {{ m }}
          </button>
        }

        <button mat-icon-button matTooltip="Aggiorna spesa effettiva"
          (click)="refresh()" [disabled]="isLoading()">
          <mat-icon>refresh</mat-icon>
        </button>
      </div>

      @if (isLoading()) {
        <app-loading-spinner/>
      } @else {

        <!-- Copy-from-previous banner -->
        @if (copiedOk()) {
          <div class="copy-banner">
            <mat-icon>check_circle</mat-icon>
            Importato il piano di {{ prevMonthLabel() }}. Controlla e salva per confermare.
          </div>
        }

        <mat-card>
          <mat-card-content style="padding: 0">
            <table>
              <thead>
                <tr>
                  <th class="sortable" style="width:200px" (click)="setSort('category_name')">
                    Categoria
                    <mat-icon class="sort-icon" [class.active]="sortCol === 'category_name'">
                      {{ sortCol === 'category_name' ? (sortDir === 1 ? 'arrow_upward' : 'arrow_downward') : 'unfold_more' }}
                    </mat-icon>
                  </th>
                  <th class="sortable" (click)="setSort('amount')">
                    Budget previsto
                    <mat-icon class="sort-icon" [class.active]="sortCol === 'amount'">
                      {{ sortCol === 'amount' ? (sortDir === 1 ? 'arrow_upward' : 'arrow_downward') : 'unfold_more' }}
                    </mat-icon>
                  </th>
                  <th class="sortable right" (click)="setSort('actual')">
                    Spesa effettiva
                    <mat-icon class="sort-icon" [class.active]="sortCol === 'actual'">
                      {{ sortCol === 'actual' ? (sortDir === 1 ? 'arrow_upward' : 'arrow_downward') : 'unfold_more' }}
                    </mat-icon>
                  </th>
                  <th class="sortable right" (click)="setSort('diff')">
                    Scostamento
                    <mat-icon class="sort-icon" [class.active]="sortCol === 'diff'">
                      {{ sortCol === 'diff' ? (sortDir === 1 ? 'arrow_upward' : 'arrow_downward') : 'unfold_more' }}
                    </mat-icon>
                  </th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                @for (line of displayLines; track line.category_id) {
                  <tr>
                    <td>
                      <span class="color-dot" [style.background]="line.color || '#9e9e9e'"></span>
                      {{ line.category_name }}
                    </td>
                    <td>
                      <mat-form-field appearance="outline" style="margin:4px 0">
                        <span matPrefix style="padding-right:4px">€</span>
                        <input matInput type="number" min="0" step="10" class="amount-input"
                          [(ngModel)]="line.amount"
                          (ngModelChange)="isDirty = true"
                          (blur)="applySort()">
                      </mat-form-field>
                    </td>
                    <td class="right" style="color:#c62828">
                      {{ line.actual > 0 ? (line.actual | currency:'EUR':'symbol':'1.2-2':'it') : '—' }}
                    </td>
                    <td class="right">
                      @if (line.amount > 0) {
                        <span [class.diff-pos]="diff(line) >= 0"
                              [class.diff-neg]="diff(line) < 0"
                              [class.diff-zero]="line.actual === 0">
                          {{ diff(line) | currency:'EUR':'symbol':'1.2-2':'it' }}
                        </span>
                      } @else {
                        <span class="diff-zero">—</span>
                      }
                    </td>
                    <td>
                      <mat-form-field appearance="outline" style="margin:4px 0">
                        <input matInput class="note-input" placeholder="Nota..."
                          [(ngModel)]="line.note"
                          (ngModelChange)="isDirty = true">
                      </mat-form-field>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </mat-card-content>
        </mat-card>

        <div class="actions">
          <button mat-raised-button color="primary" (click)="save()" [disabled]="isSaving() || !isDirty">
            <mat-icon>save</mat-icon>
            {{ isSaving() ? 'Salvataggio...' : 'Salva piano' }}
          </button>
          <button mat-stroked-button color="accent"
            [matTooltip]="'Copia i budget pianificati da ' + prevMonthLabel()"
            (click)="copyFromPrevious()" [disabled]="isCopying() || isSaving()">
            <mat-icon>content_copy</mat-icon>
            {{ isCopying() ? 'Caricamento...' : 'Copia da ' + prevMonthLabel() }}
          </button>
          <button mat-stroked-button (click)="resetZero()" [disabled]="isSaving()">
            <mat-icon>clear_all</mat-icon> Azzera tutto
          </button>
          @if (isDirty) {
            <span class="dirty-badge">Modifiche non salvate</span>
          }
          @if (savedOk()) {
            <span style="color:#2e7d32;font-size:13px">
              <mat-icon style="vertical-align:middle;font-size:16px">check_circle</mat-icon> Salvato
            </span>
          }
        </div>

        <!-- Fixed totals bar -->
        <div class="totals-bar">
          <span style="margin-right:auto">
            <span class="lbl">Totale</span>
          </span>
          <span>
            <span class="lbl">Budget</span>
            <span style="color:#1565c0">{{ totalPlanned() | currency:'EUR':'symbol':'1.0-0':'it' }}</span>
          </span>
          <span>
            <span class="lbl">Spesa effettiva</span>
            <span style="color:#c62828">{{ totalActual() | currency:'EUR':'symbol':'1.0-0':'it' }}</span>
          </span>
          <span>
            <span class="lbl">Scostamento</span>
            <span [class.diff-pos]="totalDiff() >= 0" [class.diff-neg]="totalDiff() < 0">
              {{ totalDiff() | currency:'EUR':'symbol':'1.0-0':'it' }}
            </span>
          </span>
        </div>
      }
    </div>
  `,
})
export class PlanningPage {
  private svc = inject(BudgetPlanService);
  private ref = inject(ReferenceDataService);

  selectedYear  = signal(new Date().getFullYear());
  selectedMonth = signal(new Date().getMonth() + 1);
  isLoading = signal(false);
  isSaving  = signal(false);
  isCopying = signal(false);
  savedOk   = signal(false);
  copiedOk  = signal(false);
  isDirty   = false;

  editableLines: EditLine[] = [];
  displayLines:  EditLine[] = [];   // sorted snapshot — updated only on blur / load / sort click

  // ── sorting ──────────────────────────────────────────────────────────────────
  sortCol: SortCol = 'category_name';
  sortDir: 1 | -1 = 1;

  applySort() {
    const col = this.sortCol;
    const dir = this.sortDir;
    this.displayLines = [...this.editableLines].sort((a, b) => {
      let va: number | string;
      let vb: number | string;
      switch (col) {
        case 'amount': va = a.amount;                    vb = b.amount;                   break;
        case 'actual': va = a.actual;                    vb = b.actual;                   break;
        case 'diff':   va = a.amount - a.actual;         vb = b.amount - b.actual;        break;
        case 'note':   va = a.note.toLowerCase();        vb = b.note.toLowerCase();       break;
        default:       va = a.category_name.toLowerCase(); vb = b.category_name.toLowerCase();
      }
      return va < vb ? -dir : va > vb ? dir : 0;
    });
  }

  setSort(col: SortCol) {
    if (this.sortCol === col) {
      this.sortDir = this.sortDir === 1 ? -1 : 1;
    } else {
      this.sortCol = col;
      this.sortDir = 1;
    }
    this.applySort();
  }

  // ── static data ──────────────────────────────────────────────────────────────
  readonly years = (() => {
    const curr = new Date().getFullYear();
    return Array.from({ length: 5 }, (_, i) => curr - 1 + i);
  })();

  readonly monthNames = [
    'Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu',
    'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic',
  ];

  constructor() {
    effect(() => {
      const y = this.selectedYear();
      const m = this.selectedMonth();
      untracked(() => this.loadPlan(y, m));
    });
  }

  // ── helpers for previous month ────────────────────────────────────────────────
  private prevYearMonth(): { year: number; month: number } {
    const m = this.selectedMonth();
    const y = this.selectedYear();
    return m === 1 ? { year: y - 1, month: 12 } : { year: y, month: m - 1 };
  }

  prevMonthLabel(): string {
    const { year, month } = this.prevYearMonth();
    return `${this.monthNames[month - 1]} ${year}`;
  }

  // ── load / refresh ────────────────────────────────────────────────────────────
  refresh() {
    this.loadPlan(this.selectedYear(), this.selectedMonth());
  }

  private loadPlan(year: number, month: number) {
    this.isLoading.set(true);
    this.copiedOk.set(false);
    this.svc.getPlan(year, month).subscribe({
      next: plan => {
        const planMap = new Map(plan.lines.map(l => [l.category_id, l]));
        this.editableLines = this.ref.categories().map(cat => {
          const existing = planMap.get(cat.id);
          return {
            category_id:   cat.id,
            category_name: cat.name,
            color:         cat.color,
            amount:        existing?.planned ?? 0,
            actual:        existing?.actual  ?? 0,
            note:          existing?.note    ?? '',
          };
        });
        // include categories with actuals not in ref list
        for (const line of plan.lines) {
          if (!this.editableLines.find(l => l.category_id === line.category_id)) {
            this.editableLines.push({
              category_id:   line.category_id,
              category_name: line.category_name,
              color:         line.color,
              amount:        line.planned ?? 0,
              actual:        line.actual  ?? 0,
              note:          line.note    ?? '',
            });
          }
        }
        this.isDirty = false;
        this.applySort();
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  // ── copy from previous month ──────────────────────────────────────────────────
  copyFromPrevious() {
    const { year, month } = this.prevYearMonth();
    this.isCopying.set(true);
    this.svc.getPlan(year, month).subscribe({
      next: prev => {
        const prevMap = new Map(prev.lines.map(l => [l.category_id, l]));
        let changed = false;
        for (const line of this.editableLines) {
          const p = prevMap.get(line.category_id);
          if (p && (p.planned ?? 0) > 0) {
            line.amount = p.planned ?? 0;
            line.note   = p.note ?? line.note;
            changed = true;
          }
        }
        if (changed) {
          this.isDirty = true;
          this.copiedOk.set(true);
          this.applySort();
        }
        this.isCopying.set(false);
      },
      error: () => this.isCopying.set(false),
    });
  }

  // ── save ──────────────────────────────────────────────────────────────────────
  save() {
    this.isSaving.set(true);
    this.savedOk.set(false);
    const lines = this.editableLines
      .filter(l => l.amount > 0)
      .map(l => ({ category_id: l.category_id, amount: l.amount, note: l.note || null }));

    this.svc.savePlan(this.selectedYear(), this.selectedMonth(), lines).subscribe({
      next: plan => {
        const actualMap = new Map(plan.lines.map(l => [l.category_id, l.actual]));
        for (const line of this.editableLines) {
          line.actual = actualMap.get(line.category_id) ?? 0;
        }
        this.isDirty = false;
        this.isSaving.set(false);
        this.savedOk.set(true);
        this.copiedOk.set(false);
        setTimeout(() => this.savedOk.set(false), 3000);
      },
      error: () => this.isSaving.set(false),
    });
  }

  // ── reset ─────────────────────────────────────────────────────────────────────
  resetZero() {
    for (const line of this.editableLines) { line.amount = 0; line.note = ''; }
    this.isDirty = true;
    this.copiedOk.set(false);
    this.applySort();
  }

  // ── helpers ───────────────────────────────────────────────────────────────────
  diff(line: EditLine): number { return line.amount - line.actual; }

  totalPlanned() { return this.editableLines.reduce((s, l) => s + (l.amount || 0), 0); }
  totalActual()  { return this.editableLines.reduce((s, l) => s + l.actual, 0); }
  totalDiff()    { return this.totalPlanned() - this.totalActual(); }
}
