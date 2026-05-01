import { Component, inject, signal, effect, untracked } from '@angular/core';
import { NgxEchartsDirective } from 'ngx-echarts';
import { MatCardModule } from '@angular/material/card';
import { CurrencyPipe, PercentPipe, NgIf } from '@angular/common';
import { FilterBarComponent } from '../../shared/components/filter-bar/filter-bar.component';
import { KpiCardComponent } from '../../shared/components/kpi-card/kpi-card.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner/loading-spinner.component';
import { DashboardService } from '../../core/services/dashboard.service';
import { FilterStateService } from '../../core/services/filter-state.service';
import { Summary, MonthlyPoint, CategoryTotal, TrendPoint, AccountTotal } from '../../core/models/dashboard.model';
import type { EChartsOption } from 'echarts';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [
    NgxEchartsDirective, MatCardModule, CurrencyPipe, PercentPipe, NgIf,
    FilterBarComponent, KpiCardComponent, LoadingSpinnerComponent,
  ],
  template: `
    <div class="page-container">
      <app-filter-bar/>

      @if (loading()) {
        <app-loading-spinner/>
      } @else if (summary()) {
        <!-- KPI Row -->
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;margin-bottom:24px">
          <app-kpi-card label="Entrate totali" [value]="summary()!.total_income"
            icon="trending_up" iconColor="#2e7d32" colorClass="income-amount"/>
          <app-kpi-card label="Uscite totali" [value]="summary()!.total_expenses"
            icon="trending_down" iconColor="#c62828" colorClass="expense-amount"/>
          <app-kpi-card label="Saldo" [value]="summary()!.balance"
            icon="account_balance" iconColor="#1565c0"/>
        </div>

        <!-- Charts row 1 -->
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">
          <mat-card>
            <mat-card-header><mat-card-title>Entrate vs Uscite mensili</mat-card-title></mat-card-header>
            <mat-card-content>
              <div echarts [options]="monthlyChartOpts()" style="height:300px"></div>
            </mat-card-content>
          </mat-card>

          <mat-card>
            <mat-card-header><mat-card-title>Spese per categoria</mat-card-title></mat-card-header>
            <mat-card-content>
              <div echarts [options]="categoryChartOpts()" style="height:300px"></div>
            </mat-card-content>
          </mat-card>
        </div>

        <!-- Charts row 2 -->
        <div style="display:grid;grid-template-columns:2fr 1fr;gap:16px">
          <mat-card>
            <mat-card-header><mat-card-title>Andamento nel tempo</mat-card-title></mat-card-header>
            <mat-card-content>
              <div echarts [options]="trendChartOpts()" style="height:280px"></div>
            </mat-card-content>
          </mat-card>

          <mat-card>
            <mat-card-header><mat-card-title>Per conto</mat-card-title></mat-card-header>
            <mat-card-content style="padding:16px">
              @for (acc of accountData(); track acc.id) {
                <div style="margin-bottom:12px">
                  <div style="display:flex;justify-content:space-between;font-size:14px">
                    <strong>{{ acc.name }}</strong>
                    <span [class]="acc.balance >= 0 ? 'income-amount' : 'expense-amount'">
                      {{ acc.balance | currency:'EUR':'symbol':'1.2-2':'it' }}
                    </span>
                  </div>
                  <div style="font-size:12px;color:#888">
                    +{{ acc.income | currency:'EUR':'symbol':'1.0-0':'it' }}
                    / -{{ acc.expenses | currency:'EUR':'symbol':'1.0-0':'it' }}
                  </div>
                </div>
              }
            </mat-card-content>
          </mat-card>
        </div>
      }
    </div>
  `,
})
export class DashboardPage {
  private svc = inject(DashboardService);
  private filter = inject(FilterStateService);

  loading = signal(true);
  summary = signal<Summary | null>(null);
  monthlyChartOpts = signal<EChartsOption>({});
  categoryChartOpts = signal<EChartsOption>({});
  trendChartOpts = signal<EChartsOption>({});
  accountData = signal<AccountTotal[]>([]);

  constructor() {
    effect(() => {
      const params = this.filter.queryParams();
      untracked(() => this.load(params));
    });
  }

  load(params: Record<string, string | string[]>) {
    this.loading.set(true);
    let pending = 4;
    const done = () => { if (--pending === 0) this.loading.set(false); };
    const fail = () => { pending = 1; done(); };

    this.svc.getSummary(params).subscribe({ next: s => { this.summary.set(s); done(); }, error: fail });

    this.svc.getMonthly(params).subscribe({
      next: r => { this.monthlyChartOpts.set(this.buildMonthlyChart(r.items)); done(); },
      error: fail,
    });

    this.svc.getByCategory(params, false).subscribe({
      next: r => { this.categoryChartOpts.set(this.buildCategoryChart(r.items)); done(); },
      error: fail,
    });

    this.svc.getTrend(params).subscribe({
      next: r => { this.trendChartOpts.set(this.buildTrendChart(r.items)); done(); },
      error: fail,
    });

    this.svc.getByAccount(params).subscribe({
      next: r => this.accountData.set(r.items),
      error: () => {},
    });
  }

  private buildMonthlyChart(data: MonthlyPoint[]): EChartsOption {
    return {
      tooltip: { trigger: 'axis' },
      legend: { data: ['Entrate', 'Uscite'] },
      xAxis: { type: 'category', data: data.map(d => d.month) },
      yAxis: { type: 'value', axisLabel: { formatter: (v: number) => `€${v}` } },
      series: [
        { name: 'Entrate', type: 'bar', data: data.map(d => +d.income), color: '#2e7d32' },
        { name: 'Uscite', type: 'bar', data: data.map(d => +d.expenses), color: '#c62828' },
      ],
    };
  }

  private buildCategoryChart(data: CategoryTotal[]): EChartsOption {
    const top10 = data.slice(0, 10);
    return {
      tooltip: { trigger: 'item', formatter: '{b}: €{c} ({d}%)' },
      legend: { orient: 'vertical', right: 0, top: 'middle', textStyle: { fontSize: 11 } },
      series: [{
        type: 'pie',
        radius: ['40%', '70%'],
        center: ['35%', '50%'],
        data: top10.map(c => ({
          name: c.name,
          value: +c.total,
          itemStyle: { color: c.color || undefined },
        })),
        label: { show: false },
      }],
    };
  }

  private buildTrendChart(data: TrendPoint[]): EChartsOption {
    return {
      tooltip: { trigger: 'axis' },
      legend: { data: ['Entrate', 'Uscite'] },
      xAxis: { type: 'category', data: data.map(d => d.period), boundaryGap: false },
      yAxis: { type: 'value', axisLabel: { formatter: (v: number) => `€${v}` } },
      series: [
        { name: 'Entrate', type: 'line', smooth: true, data: data.map(d => +d.income), color: '#2e7d32', areaStyle: { opacity: 0.1 } },
        { name: 'Uscite', type: 'line', smooth: true, data: data.map(d => +d.expenses), color: '#c62828', areaStyle: { opacity: 0.1 } },
      ],
    };
  }
}
