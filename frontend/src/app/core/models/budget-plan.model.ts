export interface PlanLineIn {
  category_id: number;
  amount: number;
  note: string | null;
}

export interface PlanLineOut {
  category_id: number;
  category_name: string;
  color: string | null;
  planned: number;
  actual: number;
  note: string | null;
}

export interface PlanMonthOut {
  year: number;
  month: number;
  lines: PlanLineOut[];
  total_planned: number;
  total_actual: number;
}
