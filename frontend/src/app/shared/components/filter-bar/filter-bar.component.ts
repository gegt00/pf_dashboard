import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { FilterStateService } from '../../../core/services/filter-state.service';
import { ReferenceDataService } from '../../../core/services/reference-data.service';
import { formatISO, parseISO } from 'date-fns';

@Component({
  selector: 'app-filter-bar',
  standalone: true,
  imports: [
    FormsModule,
    MatFormFieldModule, MatInputModule,
    MatSelectModule, MatSlideToggleModule,
    MatCardModule, MatButtonModule,
  ],
  styles: [`
    .preset-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 10px; }
    .month-row  { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 12px; }
    .filter-row { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; }

    .year-btn, .month-btn {
      min-width: 0;
      padding: 0 10px;
      height: 32px;
      font-size: 13px;
      line-height: 32px;
    }
    .month-btn { min-width: 44px; padding: 0 6px; }

    button.active-filter {
      background: #3f51b5;
      color: white;
    }
  `],
  template: `
    <mat-card style="margin-bottom:16px">
      <mat-card-content>

        <!-- Preset year + "Tutto" -->
        <div class="preset-row">
          <button mat-stroked-button class="year-btn"
            [class.active-filter]="!filter.fromDate() && !filter.toDate()"
            (click)="filter.clearDates()">Tutto</button>

          @for (year of years; track year) {
            <button mat-stroked-button class="year-btn"
              [class.active-filter]="filter.activeYear() === year"
              (click)="filter.setYear(year)">{{ year }}</button>
          }

          <button mat-stroked-button class="year-btn"
            [class.active-filter]="isThisMonth()"
            (click)="setThisMonth()">Questo mese</button>

          <button mat-stroked-button class="year-btn"
            [class.active-filter]="isLastMonth()"
            (click)="setLastMonth()">Mese scorso</button>
        </div>

        <!-- Month quick-select -->
        <div class="month-row">
          @for (m of months; track m.index) {
            <button mat-stroked-button class="month-btn"
              [class.active-filter]="filter.activeMonth() === m.index"
              (click)="selectMonth(m.index)">{{ m.label }}</button>
          }
        </div>

        <!-- Manual range + account + toggle -->
        <div class="filter-row">
          <mat-form-field appearance="outline" style="width:155px">
            <mat-label>Da</mat-label>
            <input matInput type="date"
              [ngModel]="fromStr()"
              (ngModelChange)="filter.setFromDate($event ? parseISO($event) : null)">
          </mat-form-field>

          <mat-form-field appearance="outline" style="width:155px">
            <mat-label>A</mat-label>
            <input matInput type="date"
              [ngModel]="toStr()"
              (ngModelChange)="filter.setToDate($event ? parseISO($event) : null)">
          </mat-form-field>

          <mat-form-field appearance="outline" style="width:200px">
            <mat-label>Conti</mat-label>
            <mat-select multiple
              [ngModel]="filter.accountIds()"
              (ngModelChange)="filter.setAccountIds($event)">
              @for (acc of ref.accounts(); track acc.id) {
                <mat-option [value]="acc.id">{{ acc.name }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <mat-slide-toggle
            [checked]="filter.excludeTransfers()"
            (change)="filter.setExcludeTransfers($event.checked)">
            Escludi trasferimenti
          </mat-slide-toggle>
        </div>

      </mat-card-content>
    </mat-card>
  `,
})
export class FilterBarComponent {
  filter = inject(FilterStateService);
  ref    = inject(ReferenceDataService);

  readonly parseISO = parseISO;

  readonly years = (() => {
    const curr = new Date().getFullYear();
    const result: number[] = [];
    for (let y = 2023; y <= curr; y++) result.push(y);
    return result;
  })();

  readonly months = [
    { index: 0,  label: 'Gen' }, { index: 1,  label: 'Feb' },
    { index: 2,  label: 'Mar' }, { index: 3,  label: 'Apr' },
    { index: 4,  label: 'Mag' }, { index: 5,  label: 'Giu' },
    { index: 6,  label: 'Lug' }, { index: 7,  label: 'Ago' },
    { index: 8,  label: 'Set' }, { index: 9,  label: 'Ott' },
    { index: 10, label: 'Nov' }, { index: 11, label: 'Dic' },
  ];

  readonly fromStr = computed(() => {
    const d = this.filter.fromDate();
    return d ? formatISO(d, { representation: 'date' }) : '';
  });

  readonly toStr = computed(() => {
    const d = this.filter.toDate();
    return d ? formatISO(d, { representation: 'date' }) : '';
  });

  selectMonth(month: number) {
    const year = this.filter.activeYear() ?? new Date().getFullYear();
    this.filter.setMonth(year, month);
  }

  setThisMonth() {
    const now = new Date();
    this.filter.setMonth(now.getFullYear(), now.getMonth());
  }

  setLastMonth() {
    const now = new Date();
    let m = now.getMonth() - 1;
    let y = now.getFullYear();
    if (m < 0) { m = 11; y--; }
    this.filter.setMonth(y, m);
  }

  isThisMonth(): boolean {
    const now = new Date();
    return this.filter.activeMonth() === now.getMonth() &&
           this.filter.activeYear()  === now.getFullYear();
  }

  isLastMonth(): boolean {
    let m = new Date().getMonth() - 1;
    let y = new Date().getFullYear();
    if (m < 0) { m = 11; y--; }
    return this.filter.activeMonth() === m && this.filter.activeYear() === y;
  }
}
