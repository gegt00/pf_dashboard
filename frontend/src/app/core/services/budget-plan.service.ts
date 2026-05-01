import { Injectable, inject } from '@angular/core';
import { ApiService } from './api.service';
import { PlanMonthOut, PlanLineIn } from '../models/budget-plan.model';

@Injectable({ providedIn: 'root' })
export class BudgetPlanService {
  private api = inject(ApiService);

  getPlan(year: number, month: number) {
    return this.api.get<PlanMonthOut>(`/plans/${year}/${month}`);
  }

  savePlan(year: number, month: number, lines: PlanLineIn[]) {
    return this.api.put<PlanMonthOut>(`/plans/${year}/${month}`, { lines });
  }
}
