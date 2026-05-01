import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { CurrencyPipe, DatePipe, PercentPipe } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { NgxEchartsDirective } from 'ngx-echarts';
import type { EChartsOption } from 'echarts';
import { FilterBarComponent } from '../../shared/components/filter-bar/filter-bar.component';
import { KpiCardComponent } from '../../shared/components/kpi-card/kpi-card.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner/loading-spinner.component';
import { DashboardService } from '../../core/services/dashboard.service';
import { FilterStateService } from '../../core/services/filter-state.service';

interface SavingsMonth {
  month: string;
  income: number;
  expenses: number;
  savings: number;
  rate: number;
}

@Component({
  selector: 'app-savings-page',
  standalone: true,
  imports: [
    MatCardModule, CurrencyPipe, PercentPipe, NgxEchartsDirective,
    FilterBarComponent, KpiCardComponent, LoadingSpinnerComponent,
  ],
  styles: [`
    .page-container { padding: 24px; max-width: 1100px; margin: 0 auto; }
    .kpi-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 16px; margin-bottom: 24px; }

    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    th { text-align: left; padding: 10px 12px; border-bottom: 2px solid #e0e0e0; color: #666; font-weight: 600; }
    td { padding: 10px 12px; border-bottom: 1px solid #f0f0f0; }
    tr:last-child td { border-bottom: none; font-weight: 700; background: #fafafa; font-size: 16px; padding: 12px 12px; }
    .right { text-align: right; }
    .pos { color: #2e7d32; } .neg { color: #c62828; }

    .rate-bar-wrap { display: flex; align-items: center; gap: 8px; }
    .rate-bar { height: 8px; border-radius: 4px; min-width: 2px; transition: width .3s; }
  `],
  template: `
    <div class="page-container">
      <app-filter-bar/>

      @if (loading()) {
        <app-loading-spinner/>
      } @else {
        <!-- KPIs -->
        <div class="kpi-row">
          <app-kpi-card label="Risparmio totale"     [value]="totalSavings()"   icon="savings"      iconColor="#1565c0"/>
          <app-kpi-card label="Tasso medio risparmio" [value]="avgRate()"        icon="percent"      iconColor="#6a1b9a" [isPercent]="true"/>
          <app-kpi-card label="Miglior mese"          [value]="bestMonth()?.savings ?? 0"  icon="trending_up"   iconColor="#2e7d32"/>
          <app-kpi-card label="Mese più costoso"      [value]="worstMonth()?.expenses ?? 0" icon="trending_down" iconColor="#c62828"/>
        </div>

        <!-- Chart -->
        <mat-card style="margin-bottom: 24px">
          <mat-card-header><mat-card-title>Risparmio mensile &amp; tasso</mat-card-title></mat-card-header>
          <mat-card-content>
            <div echarts [options]="chartOpts()" style="height: 320px"></div>
          </mat-card-content>
        </mat-card>

        <!-- Table -->
        <mat-card>
          <mat-card-header><mat-card-title>Dettaglio mese per mese</mat-card-title></mat-card-header>
          <mat-card-content>
            <table>
              <thead>
                <tr>
                  <th>Mese</th>
                  <th class="right">Entrate</th>
                  <th class="right">Uscite</th>
                  <th class="right">Risparmio</th>
                  <th>Tasso</th>
                </tr>
              </thead>
              <tbody>
                @for (m of months(); track m.month) {
                  <tr>
                    <td>{{ m.month }}</td>
                    <td class="right pos">{{ m.income | currency:'EUR':'symbol':'1.0-0':'it' }}</td>
                    <td class="right neg">{{ m.expenses | currency:'EUR':'symbol':'1.0-0':'it' }}</td>
                    <td class="right" [class.pos]="m.savings >= 0" [class.neg]="m.savings < 0">
                      {{ m.savings | currency:'EUR':'symbol':'1.0-0':'it' }}
                    </td>
                    <td>
                      <div class="rate-bar-wrap">
                        <div class="rate-bar"
                          [style.width.px]="rateBarWidth(m.rate)"
                          [style.background]="m.rate >= 0 ? '#43a047' : '#e53935'"></div>
                        <span [class.pos]="m.rate >= 0" [class.neg]="m.rate < 0">
                          {{ m.rate | percent:'1.0-0' }}
                        </span>
                      </div>
                    </td>
                  </tr>
                }
                <!-- Totals row -->
                @if (months().length > 1) {
                  <tr>
                    <td>Totale</td>
                    <td class="right pos">{{ totalIncome() | currency:'EUR':'symbol':'1.0-0':'it' }}</td>
                    <td class="right neg">{{ totalExpenses() | currency:'EUR':'symbol':'1.0-0':'it' }}</td>
                    <td class="right" [class.pos]="totalSavings() >= 0" [class.neg]="totalSavings() < 0">
                      {{ totalSavings() | currency:'EUR':'symbol':'1.0-0':'it' }}
                    </td>
                    <td>
                      <div class="rate-bar-wrap">
                        <div class="rate-bar"
                          [style.width.px]="rateBarWidth(avgRate())"
                          [style.background]="avgRate() >= 0 ? '#43a047' : '#e53935'"></div>
                        <span [class.pos]="avgRate() >= 0" [class.neg]="avgRate() < 0">
                          {{ avgRate() | percent:'1.0-0' }}
                        </span>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </mat-card-content>
        </mat-card>
      }
    </div>
  `,
})
export class SavingsPage {
  private filter = inject(FilterStateService);
  private svc    = inject(DashboardService);

  loading = signal(true);
  months  = signal<SavingsMonth[]>([]);

  readonly totalIncome   = computed(() => this.months().reduce((s, m) => s + m.income, 0));
  readonly totalExpenses = computed(() => this.months().reduce((s, m) => s + m.expenses, 0));
  readonly totalSavings  = computed(() => this.months().reduce((s, m) => s + m.savings, 0));
  readonly avgRate = computed(() => {
    const ms = this.months().filter(m => m.income > 0);
    return ms.length ? ms.reduce((s, m) => s + m.rate, 0) / ms.length : 0;
  });
  readonly bestMonth  = computed(() =>
    this.months().reduce<SavingsMonth | null>((b, m) => (!b || m.savings > b.savings) ? m : b, null)
  );
  readonly worstMonth = computed(() =>
    this.months().reduce<SavingsMonth | null>((b, m) => (!b || m.expenses > b.expenses) ? m : b, null)
  );

  readonly chartOpts = computed<EChartsOption>(() => {
    const ms = this.months();
    return {
      tooltip: { trigger: 'axis' },
      legend: { data: ['Risparmio', 'Tasso %'] },
      xAxis: { type: 'category', data: ms.map(m => m.month) },
      yAxis: [
        { type: 'value', axisLabel: { formatter: (v: number) => `€${v}` } },
        { type: 'value', axisLabel: { formatter: (v: number) => `${(v * 100).toFixed(0)}%` }, min: 0, max: 1 },
      ],
      series: [
        {
          name: 'Risparmio', type: 'bar', yAxisIndex: 0,
          data: ms.map(m => m.savings),
          itemStyle: { color: (p: any) => p.value >= 0 ? '#43a047' : '#e53935' },
        },
        {
          name: 'Tasso %', type: 'line', yAxisIndex: 1,
          data: ms.map(m => +(m.rate.toFixed(3))),
          smooth: true, lineStyle: { color: '#1565c0', width: 2 },
          itemStyle: { color: '#1565c0' },
          symbol: 'circle', symbolSize: 6,
        },
      ],
    };
  });

  constructor() {
    effect(() => {
      const params = this.filter.queryParams();
      untracked(() => this.load(params));
    });
  }

  private load(params: Record<string, string | string[]>) {
    this.loading.set(true);
    this.svc.getMonthly(params).subscribe({
      next: r => {
        this.months.set(r.items.map(m => {
          const savings = m.income - m.expenses;
          return {
            month: m.month,
            income: m.income,
            expenses: m.expenses,
            savings,
            rate: m.income > 0 ? savings / m.income : 0,
          };
        }));
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  rateBarWidth(rate: number): number {
    return Math.min(Math.abs(rate) * 80, 80);
  }
}
