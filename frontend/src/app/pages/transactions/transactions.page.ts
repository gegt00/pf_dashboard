import { Component, inject, signal, effect, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatTableModule } from '@angular/material/table';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatCardModule } from '@angular/material/card';
import { CurrencyPipe, DatePipe, NgClass } from '@angular/common';
import { debounceTime, distinctUntilChanged, Subject } from 'rxjs';
import { FilterBarComponent } from '../../shared/components/filter-bar/filter-bar.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner/loading-spinner.component';
import { TransactionService } from '../../core/services/transaction.service';
import { FilterStateService } from '../../core/services/filter-state.service';
import { Transaction, TransactionList } from '../../core/models/transaction.model';

@Component({
  selector: 'app-transactions-page',
  standalone: true,
  imports: [
    FormsModule,
    MatTableModule, MatSortModule, MatPaginatorModule,
    MatFormFieldModule, MatInputModule, MatIconModule, MatButtonModule,
    MatSidenavModule, MatCardModule,
    CurrencyPipe, DatePipe, NgClass,
    FilterBarComponent, LoadingSpinnerComponent,
  ],
  template: `
    <div class="page-container" style="padding-bottom:72px">
      <app-filter-bar/>

      <!-- Search -->
      <mat-form-field appearance="outline" style="width:100%;margin-bottom:16px">
        <mat-label>Cerca per titolo o nota</mat-label>
        <mat-icon matPrefix>search</mat-icon>
        <input matInput [(ngModel)]="searchText" (ngModelChange)="onSearch($event)" placeholder="es. Stipendio, Amazon...">
        @if (searchText) {
          <button matSuffix mat-icon-button (click)="searchText=''; onSearch('')"><mat-icon>close</mat-icon></button>
        }
      </mat-form-field>

      @if (loading()) {
        <app-loading-spinner/>
      } @else {
        <mat-card style="padding-bottom:0">
          <table mat-table [dataSource]="data().items" matSort (matSortChange)="onSort($event)">

            <ng-container matColumnDef="transacted_at">
              <th mat-header-cell *matHeaderCellDef mat-sort-header>Data</th>
              <td mat-cell *matCellDef="let tx">{{ tx.transacted_at | date:'dd/MM/yyyy' }}</td>
            </ng-container>

            <ng-container matColumnDef="account_name">
              <th mat-header-cell *matHeaderCellDef>Conto</th>
              <td mat-cell *matCellDef="let tx">{{ tx.account_name }}</td>
            </ng-container>

            <ng-container matColumnDef="title">
              <th mat-header-cell *matHeaderCellDef mat-sort-header>Titolo</th>
              <td mat-cell *matCellDef="let tx">
                {{ tx.emoji }} {{ tx.title || '—' }}
                @if (tx.is_transfer) { <span style="font-size:11px;padding:2px 6px;background:#e0e0e0;border-radius:4px;margin-left:4px">trasferimento</span> }
              </td>
            </ng-container>

            <ng-container matColumnDef="category_name">
              <th mat-header-cell *matHeaderCellDef>Categoria</th>
              <td mat-cell *matCellDef="let tx">{{ tx.category_name || '—' }}</td>
            </ng-container>

            <ng-container matColumnDef="amount">
              <th mat-header-cell *matHeaderCellDef mat-sort-header style="text-align:right">Importo</th>
              <td mat-cell *matCellDef="let tx" style="text-align:right">
                <span [ngClass]="tx.is_transfer ? 'transfer-amount' : tx.is_income ? 'income-amount' : 'expense-amount'">
                  {{ tx.is_income ? '+' : '-' }}{{ (tx.amount < 0 ? -tx.amount : tx.amount) | currency:'EUR':'symbol':'1.2-2':'it' }}
                </span>
              </td>
            </ng-container>

            <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
            <tr mat-row *matRowDef="let row; columns: displayedColumns;"
              style="cursor:pointer"
              (click)="selectTx(row)"></tr>
          </table>

          <mat-paginator
            [length]="data().total"
            [pageSize]="pageSize"
            [pageSizeOptions]="[25, 50, 100]"
            (page)="onPage($event)"/>
        </mat-card>

        <!-- Fixed totals bar -->
        <div style="
          position:fixed; bottom:0; left:0; right:0; z-index:200;
          display:flex; align-items:center; gap:24px; flex-wrap:wrap;
          padding:14px 32px;
          background:white;
          border-top:2px solid #e0e0e0;
          box-shadow:0 -4px 16px rgba(0,0,0,0.10);
          font-size:16px; font-weight:700;
        ">
          <span style="color:#666;font-weight:400;font-size:13px;margin-right:auto">
            {{ data().total }} transazioni
          </span>
          <span class="income-amount">
            <span style="font-weight:400;font-size:13px;color:#888">Entrate&nbsp;</span>
            +{{ data().total_income | currency:'EUR':'symbol':'1.2-2':'it' }}
          </span>
          <span style="color:#e0e0e0">|</span>
          <span class="expense-amount">
            <span style="font-weight:400;font-size:13px;color:#888">Uscite&nbsp;</span>
            -{{ data().total_expenses | currency:'EUR':'symbol':'1.2-2':'it' }}
          </span>
          <span style="color:#e0e0e0">|</span>
          <span [ngClass]="data().balance >= 0 ? 'income-amount' : 'expense-amount'">
            <span style="font-weight:400;font-size:13px;color:#888">Saldo&nbsp;</span>
            {{ data().balance >= 0 ? '+' : '' }}{{ data().balance | currency:'EUR':'symbol':'1.2-2':'it' }}
          </span>
        </div>
      }
    </div>

    <!-- Detail drawer (simple overlay) -->
    @if (selectedTx()) {
      <div style="position:fixed;top:0;right:0;width:380px;height:100vh;background:white;box-shadow:-4px 0 16px rgba(0,0,0,.2);z-index:100;overflow-y:auto;padding:24px">
        <button mat-icon-button (click)="selectedTx.set(null)" style="float:right"><mat-icon>close</mat-icon></button>
        <h3>Dettaglio transazione</h3>
        <table style="width:100%;border-collapse:collapse">
          <tr><td style="padding:6px 0;color:#666">Data</td><td>{{ selectedTx()!.transacted_at | date:'dd/MM/yyyy HH:mm' }}</td></tr>
          <tr><td style="padding:6px 0;color:#666">Titolo</td><td>{{ selectedTx()!.title || '—' }}</td></tr>
          <tr><td style="padding:6px 0;color:#666">Importo</td><td [ngClass]="selectedTx()!.is_income ? 'income-amount' : 'expense-amount'">
            {{ selectedTx()!.is_income ? '+' : '-' }}{{ (selectedTx()!.amount < 0 ? -selectedTx()!.amount : selectedTx()!.amount) | currency:'EUR':'symbol':'1.2-2':'it' }}
          </td></tr>
          <tr><td style="padding:6px 0;color:#666">Conto</td><td>{{ selectedTx()!.account_name }}</td></tr>
          <tr><td style="padding:6px 0;color:#666">Categoria</td><td>{{ selectedTx()!.category_name || '—' }}</td></tr>
          <tr><td style="padding:6px 0;color:#666">Sottocategoria</td><td>{{ selectedTx()!.subcategory_name || '—' }}</td></tr>
          <tr><td style="padding:6px 0;color:#666">Note</td><td style="white-space:pre-wrap">{{ selectedTx()!.note || '—' }}</td></tr>
        </table>
      </div>
    }
  `,
})
export class TransactionsPage {
  private svc = inject(TransactionService);
  private filter = inject(FilterStateService);

  displayedColumns = ['transacted_at', 'account_name', 'title', 'category_name', 'amount'];
  loading = signal(true);
  data = signal<TransactionList>({ items: [], total: 0, page: 1, page_size: 50, total_income: 0, total_expenses: 0, balance: 0 });
  selectedTx = signal<Transaction | null>(null);

  searchText = '';
  page = 1;
  pageSize = 50;
  sortBy = 'transacted_at';
  sortDir: 'asc' | 'desc' = 'desc';

  private search$ = new Subject<string>();

  constructor() {
    this.search$.pipe(debounceTime(300), distinctUntilChanged()).subscribe(() => {
      this.page = 1;
      this.loadData();
    });

    effect(() => {
      this.filter.queryParams(); // track
      untracked(() => { this.page = 1; this.loadData(); });
    });
  }

  loadData() {
    this.loading.set(true);
    const params = this.filter.queryParams();
    const filters = {
      ...params,
      page: String(this.page),
      page_size: String(this.pageSize),
      sort_by: this.sortBy,
      sort_dir: this.sortDir,
      ...(this.searchText ? { search: this.searchText } : {}),
    } as Record<string, string | string[]>;

    this.svc.list(filters as any).subscribe({
      next: d => { this.data.set(d); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  onSearch(v: string) { this.search$.next(v); }
  onSort(s: Sort) { this.sortBy = s.active; this.sortDir = s.direction as 'asc' | 'desc' || 'desc'; this.loadData(); }
  onPage(e: PageEvent) { this.page = e.pageIndex + 1; this.pageSize = e.pageSize; this.loadData(); }
  selectTx(tx: Transaction) { this.selectedTx.set(tx); }
}
