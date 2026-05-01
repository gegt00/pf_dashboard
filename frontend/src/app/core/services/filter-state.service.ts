import { Injectable, signal, computed } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class FilterStateService {
  readonly fromDate = signal<Date | null>(null);
  readonly toDate   = signal<Date | null>(null);
  readonly accountIds = signal<number[]>([]);
  readonly excludeTransfers = signal(true);

  // Derived: which full year is selected (null otherwise)
  readonly activeYear = computed<number | null>(() => {
    const from = this.fromDate();
    const to   = this.toDate();
    if (!from || !to) return null;
    if (
      from.getMonth() === 0 && from.getDate() === 1 &&
      to.getMonth() === 11 && to.getDate() === 31 &&
      from.getFullYear() === to.getFullYear()
    ) return from.getFullYear();
    return null;
  });

  // Derived: which month (0-based) is selected within a year (null otherwise)
  readonly activeMonth = computed<number | null>(() => {
    const from = this.fromDate();
    const to   = this.toDate();
    if (!from || !to) return null;
    if (from.getMonth() !== to.getMonth() || from.getFullYear() !== to.getFullYear()) return null;
    const lastDay = new Date(from.getFullYear(), from.getMonth() + 1, 0).getDate();
    if (from.getDate() === 1 && to.getDate() === lastDay) return from.getMonth();
    return null;
  });

  readonly queryParams = computed(() => {
    const params: Record<string, string | string[]> = {
      exclude_transfers: String(this.excludeTransfers()),
    };
    if (this.fromDate()) params['from'] = this.localIso(this.fromDate()!);
    if (this.toDate())   params['to']   = this.localIso(this.toDate()!);
    if (this.accountIds().length)
      params['account_ids'] = this.accountIds().map(String);
    return params;
  });

  /** Format as naive local ISO (no Z / offset) so backend TIMESTAMP WITHOUT TZ matches. */
  private localIso(d: Date): string {
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` +
           `T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  }

  setFromDate(d: Date | null) { this.fromDate.set(d); }
  setToDate(d: Date | null)   { this.toDate.set(d); }
  setAccountIds(ids: number[]) { this.accountIds.set(ids); }
  setExcludeTransfers(v: boolean) { this.excludeTransfers.set(v); }

  clearDates() {
    this.fromDate.set(null);
    this.toDate.set(null);
  }

  setYear(year: number) {
    this.fromDate.set(new Date(year, 0, 1));
    this.toDate.set(new Date(year, 11, 31, 23, 59, 59));
  }

  setMonth(year: number, month: number) {
    this.fromDate.set(new Date(year, month, 1));
    this.toDate.set(new Date(year, month + 1, 0, 23, 59, 59));
  }
}
