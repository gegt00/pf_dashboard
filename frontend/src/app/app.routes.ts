import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./pages/dashboard/dashboard.page').then(m => m.DashboardPage),
  },
  {
    path: 'transactions',
    loadComponent: () =>
      import('./pages/transactions/transactions.page').then(m => m.TransactionsPage),
  },
  {
    path: 'savings',
    loadComponent: () =>
      import('./pages/savings/savings.page').then(m => m.SavingsPage),
  },
  {
    path: 'planning',
    loadComponent: () =>
      import('./pages/planning/planning.page').then(m => m.PlanningPage),
  },
  {
    path: 'categories',
    loadComponent: () =>
      import('./pages/categories/categories.page').then(m => m.CategoriesPage),
  },
  {
    path: 'import',
    loadComponent: () =>
      import('./pages/import/import.page').then(m => m.ImportPage),
  },
  { path: '**', redirectTo: 'dashboard' },
];
