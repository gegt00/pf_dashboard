export interface ImportRun {
  id: number;
  filename: string;
  rows_total: number;
  rows_inserted: number;
  rows_skipped: number;
  rows_errored: number;
  started_at: string;
  finished_at: string | null;
  status: 'processing' | 'done' | 'failed';
}
