import { Injectable, inject } from '@angular/core';
import { ApiService } from './api.service';
import { CategoriesTransactionsOut } from '../models/category-detail.model';

@Injectable({ providedIn: 'root' })
export class CategoryService {
  private api = inject(ApiService);

  getWithTransactions(params: Record<string, string | string[]>) {
    return this.api.get<CategoriesTransactionsOut>('/categories/transactions', params);
  }
}
