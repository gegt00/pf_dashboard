export interface Subcategory {
  id: number;
  name: string;
}

export interface Category {
  id: number;
  name: string;
  color: string | null;
  icon: string | null;
  subcategories: Subcategory[];
}

export interface Account {
  id: number;
  name: string;
}
