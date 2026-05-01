export interface Summary {
  total_income: number;
  total_expenses: number;
  balance: number;
  savings_rate: number | null;
}

export interface MonthlyPoint {
  month: string;
  income: number;
  expenses: number;
}

export interface SubcategoryTotal {
  id: number;
  name: string;
  total: number;
}

export interface CategoryTotal {
  id: number;
  name: string;
  color: string | null;
  total: number;
  subcategories: SubcategoryTotal[];
}

export interface TrendPoint {
  period: string;
  income: number;
  expenses: number;
}

export interface AccountTotal {
  id: number;
  name: string;
  income: number;
  expenses: number;
  balance: number;
}
