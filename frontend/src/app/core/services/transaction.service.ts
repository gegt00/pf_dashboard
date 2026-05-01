import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { Transaction, TransactionList } from '../models/transaction.model';

export interface TransactionFilters {
  from?: string;
  to?: string;
  account_ids?: string[];
  category_ids?: string[];
  income?: string;
  exclude_transfers?: string;
  search?: string;
  page?: string;
  page_size?: string;
  sort_by?: string;
  sort_dir?: string;
}

@Injectable({ providedIn: 'root' })
export class TransactionService {
  constructor(private api: ApiService) {}

  list(filters: TransactionFilters): Observable<TransactionList> {
    return this.api.get<TransactionList>('/transactions', filters as Record<string, string | string[]>);
  }

  get(id: number): Observable<Transaction> {
    return this.api.get<Transaction>(`/transactions/${id}`);
  }

  patch(id: number, body: Partial<Transaction>): Observable<Transaction> {
    return this.api.patch<Transaction>(`/transactions/${id}`, body);
  }
}
