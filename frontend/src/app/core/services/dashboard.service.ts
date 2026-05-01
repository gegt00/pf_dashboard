import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import {
  Summary, MonthlyPoint, CategoryTotal, TrendPoint, AccountTotal
} from '../models/dashboard.model';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  constructor(private api: ApiService) {}

  getSummary(params: Record<string, string | string[]>): Observable<Summary> {
    return this.api.get<Summary>('/dashboard/summary', params);
  }

  getMonthly(params: Record<string, string | string[]>): Observable<{ items: MonthlyPoint[] }> {
    return this.api.get('/dashboard/monthly', params);
  }

  getByCategory(
    params: Record<string, string | string[]>,
    income?: boolean
  ): Observable<{ items: CategoryTotal[] }> {
    const p = income != null ? { ...params, income: String(income) } : params;
    return this.api.get('/dashboard/by-category', p);
  }

  getTrend(
    params: Record<string, string | string[]>,
    granularity: 'day' | 'week' | 'month' = 'month'
  ): Observable<{ items: TrendPoint[] }> {
    return this.api.get('/dashboard/trend', { ...params, granularity });
  }

  getByAccount(params: Record<string, string | string[]>): Observable<{ items: AccountTotal[] }> {
    return this.api.get('/dashboard/by-account', params);
  }
}
