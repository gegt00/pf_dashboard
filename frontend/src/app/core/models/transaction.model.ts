export interface Transaction {
  id: number;
  account_id: number;
  account_name: string;
  amount: number;
  currency: string;
  title: string | null;
  note: string | null;
  transacted_at: string;
  is_income: boolean;
  special_type: string | null;
  category_id: number | null;
  category_name: string | null;
  subcategory_id: number | null;
  subcategory_name: string | null;
  emoji: string | null;
  is_transfer: boolean;
}

export interface TransactionList {
  items: Transaction[];
  total: number;
  page: number;
  page_size: number;
  total_income: number;
  total_expenses: number;
  balance: number;
}
