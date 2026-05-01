export interface TxBrief {
  id: number;
  title: string | null;
  transacted_at: string;
  amount: number;
  is_income: boolean;
  subcategory_name: string | null;
  emoji: string | null;
}

export interface CategoryWithTransactions {
  id: number;
  name: string;
  color: string | null;
  icon: string | null;
  total: number;
  transactions: TxBrief[];
}

export interface CategoriesTransactionsOut {
  categories: CategoryWithTransactions[];
  uncategorized: TxBrief[];
}
