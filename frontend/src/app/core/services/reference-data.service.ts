import { Injectable, signal } from '@angular/core';
import { ApiService } from './api.service';
import { Account, Category } from '../models/reference.model';

@Injectable({ providedIn: 'root' })
export class ReferenceDataService {
  readonly accounts = signal<Account[]>([]);
  readonly categories = signal<Category[]>([]);

  constructor(private api: ApiService) {
    this.reload();
  }

  reload() {
    this.api.get<Account[]>('/accounts').subscribe(a => this.accounts.set(a));
    this.api.get<Category[]>('/categories').subscribe(c => this.categories.set(c));
  }
}
