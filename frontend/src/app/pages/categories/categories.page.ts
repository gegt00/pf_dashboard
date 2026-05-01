import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { CurrencyPipe, DatePipe, NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { FilterBarComponent } from '../../shared/components/filter-bar/filter-bar.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner/loading-spinner.component';
import { FilterStateService } from '../../core/services/filter-state.service';
import { CategoryService } from '../../core/services/category.service';
import { CategoryWithTransactions, TxBrief } from '../../core/models/category-detail.model';

type IncomeFilter = 'expense' | 'income' | 'all';

@Component({
  selector: 'app-categories-page',
  standalone: true,
  imports: [
    FormsModule,
    MatExpansionModule, MatButtonToggleModule,
    MatFormFieldModule, MatInputModule, MatIconModule, MatButtonModule, MatCardModule,
    CurrencyPipe, DatePipe, NgClass,
    FilterBarComponent, LoadingSpinnerComponent,
  ],
  styles: [`
    .page-container { padding: 24px; max-width: 1100px; margin: 0 auto; }
    .controls { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; margin-bottom: 20px; }

    .color-dot {
      display: inline-block; width: 12px; height: 12px;
      border-radius: 50%; margin-right: 8px; flex-shrink: 0;
    }
    .panel-title { display: flex; align-items: center; font-weight: 500; }
    .panel-desc  { display: flex; gap: 16px; color: #666; font-size: 13px; }
    .panel-total { font-weight: 600; color: #333; }

    .subcat-row {
      display: flex; flex-wrap: wrap; gap: 6px; padding: 8px 0 12px;
      border-bottom: 1px solid #f0f0f0; margin-bottom: 8px;
    }
    .subcat-badge {
      font-size: 12px; padding: 2px 8px; border-radius: 12px;
      background: #e8eaf6; color: #3f51b5; white-space: nowrap;
    }

    .tx-list { display: flex; flex-direction: column; gap: 2px; }
    .tx-row {
      display: grid;
      grid-template-columns: 28px 1fr auto auto auto;
      align-items: center; gap: 8px;
      padding: 6px 4px; border-radius: 4px;
      font-size: 14px;
    }
    .tx-row:hover { background: #f5f5f5; }
    .tx-emoji  { text-align: center; font-size: 16px; }
    .tx-title  { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tx-subcat {
      font-size: 11px; padding: 1px 6px; border-radius: 10px;
      background: #eeeeee; color: #555; white-space: nowrap;
    }
    .tx-date   { color: #888; font-size: 12px; white-space: nowrap; }
    .tx-amount { font-weight: 500; text-align: right; white-space: nowrap; }
    .income-amount  { color: #388e3c; }
    .expense-amount { color: #d32f2f; }

    .empty-state { text-align: center; padding: 48px; color: #999; }
  `],
  template: `
    <div class="page-container">
      <app-filter-bar/>

      <div class="controls">
        <mat-button-toggle-group
          [ngModel]="incomeFilter()"
          (ngModelChange)="incomeFilter.set($event)">
          <mat-button-toggle value="expense">Spese</mat-button-toggle>
          <mat-button-toggle value="income">Entrate</mat-button-toggle>
          <mat-button-toggle value="all">Tutte</mat-button-toggle>
        </mat-button-toggle-group>

        <mat-form-field appearance="outline" style="flex:1;min-width:200px">
          <mat-label>Cerca per titolo</mat-label>
          <mat-icon matPrefix>search</mat-icon>
          <input matInput [(ngModel)]="searchText" placeholder="es. Amazon, Esselunga...">
          @if (searchText) {
            <button matSuffix mat-icon-button (click)="searchText=''">
              <mat-icon>close</mat-icon>
            </button>
          }
        </mat-form-field>
      </div>

      @if (loading()) {
        <app-loading-spinner/>
      } @else if (filteredCategories().length === 0 && filteredUncategorized().length === 0) {
        <div class="empty-state">
          <mat-icon style="font-size:48px;height:48px;width:48px;color:#ccc">category</mat-icon>
          <p>Nessuna transazione nel periodo selezionato</p>
        </div>
      } @else {
        <mat-accordion multi>
          @for (cat of filteredCategories(); track cat.id) {
            <mat-expansion-panel>
              <mat-expansion-panel-header>
                <mat-panel-title class="panel-title">
                  <span class="color-dot" [style.background]="cat.color || '#9e9e9e'"></span>
                  {{ cat.name }}
                </mat-panel-title>
                <mat-panel-description class="panel-desc">
                  <span>{{ cat.transactions.length }} transazioni</span>
                  <span class="panel-total">
                    {{ cat.total | currency:'EUR':'symbol':'1.2-2':'it' }}
                  </span>
                </mat-panel-description>
              </mat-expansion-panel-header>

              <!-- Subcategory breakdown -->
              @if (subcategoryTotals(cat.transactions).length > 1) {
                <div class="subcat-row">
                  @for (sc of subcategoryTotals(cat.transactions); track sc.name) {
                    <span class="subcat-badge">
                      {{ sc.name }} — {{ sc.total | currency:'EUR':'symbol':'1.2-2':'it' }}
                    </span>
                  }
                </div>
              }

              <!-- Transaction rows -->
              <div class="tx-list">
                @for (tx of cat.transactions; track tx.id) {
                  <div class="tx-row">
                    <span class="tx-emoji">{{ tx.emoji || '' }}</span>
                    <span class="tx-title">{{ tx.title || '—' }}</span>
                    @if (tx.subcategory_name) {
                      <span class="tx-subcat">{{ tx.subcategory_name }}</span>
                    } @else {
                      <span></span>
                    }
                    <span class="tx-date">{{ tx.transacted_at | date:'dd/MM/yy' }}</span>
                    <span class="tx-amount"
                      [ngClass]="tx.is_income ? 'income-amount' : 'expense-amount'">
                      {{ tx.is_income ? '+' : '-' }}{{ absAmount(tx.amount) | currency:'EUR':'symbol':'1.2-2':'it' }}
                    </span>
                  </div>
                }
              </div>
            </mat-expansion-panel>
          }

          <!-- Uncategorized -->
          @if (filteredUncategorized().length) {
            <mat-expansion-panel>
              <mat-expansion-panel-header>
                <mat-panel-title class="panel-title">
                  <span class="color-dot" style="background:#bdbdbd"></span>
                  Senza categoria
                </mat-panel-title>
                <mat-panel-description class="panel-desc">
                  <span>{{ filteredUncategorized().length }} transazioni</span>
                  <span class="panel-total">
                    {{ uncategorizedTotal() | currency:'EUR':'symbol':'1.2-2':'it' }}
                  </span>
                </mat-panel-description>
              </mat-expansion-panel-header>

              <div class="tx-list">
                @for (tx of filteredUncategorized(); track tx.id) {
                  <div class="tx-row">
                    <span class="tx-emoji">{{ tx.emoji || '' }}</span>
                    <span class="tx-title">{{ tx.title || '—' }}</span>
                    <span></span>
                    <span class="tx-date">{{ tx.transacted_at | date:'dd/MM/yy' }}</span>
                    <span class="tx-amount"
                      [ngClass]="tx.is_income ? 'income-amount' : 'expense-amount'">
                      {{ tx.is_income ? '+' : '-' }}{{ absAmount(tx.amount) | currency:'EUR':'symbol':'1.2-2':'it' }}
                    </span>
                  </div>
                }
              </div>
            </mat-expansion-panel>
          }
        </mat-accordion>
      }
    </div>
  `,
})
export class CategoriesPage {
  private filter = inject(FilterStateService);
  private svc    = inject(CategoryService);

  loading      = signal(true);
  incomeFilter = signal<IncomeFilter>('expense');
  searchText   = '';

  private rawCategories   = signal<CategoryWithTransactions[]>([]);
  private rawUncategorized = signal<TxBrief[]>([]);

  readonly filteredCategories = computed(() => {
    const q = this.searchText.toLowerCase().trim();
    return this.rawCategories().map(cat => ({
      ...cat,
      transactions: q
        ? cat.transactions.filter(tx => (tx.title ?? '').toLowerCase().includes(q))
        : cat.transactions,
    })).filter(cat => cat.transactions.length > 0);
  });

  readonly filteredUncategorized = computed(() => {
    const q = this.searchText.toLowerCase().trim();
    return q
      ? this.rawUncategorized().filter(tx => (tx.title ?? '').toLowerCase().includes(q))
      : this.rawUncategorized();
  });

  readonly uncategorizedTotal = computed(() =>
    this.filteredUncategorized().reduce((s, tx) => s + Math.abs(tx.amount), 0)
  );

  constructor() {
    effect(() => {
      const params = this.filter.queryParams();
      const mode   = this.incomeFilter();
      untracked(() => this.load(params, mode));
    });
  }

  private load(params: Record<string, string | string[]>, mode: IncomeFilter) {
    this.loading.set(true);
    const extra: Record<string, string> = {};
    if (mode === 'expense') extra['income'] = 'false';
    if (mode === 'income')  extra['income'] = 'true';

    this.svc.getWithTransactions({ ...params, ...extra }).subscribe({
      next: data => {
        this.rawCategories.set(data.categories);
        this.rawUncategorized.set(data.uncategorized);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  subcategoryTotals(txs: TxBrief[]): { name: string; total: number }[] {
    const map = new Map<string, number>();
    for (const tx of txs) {
      const key = tx.subcategory_name ?? '—';
      map.set(key, (map.get(key) ?? 0) + Math.abs(tx.amount));
    }
    return Array.from(map.entries())
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total);
  }

  absAmount(v: number): number {
    return v < 0 ? -v : v;
  }
}
