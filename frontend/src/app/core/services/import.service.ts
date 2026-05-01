import { Injectable } from '@angular/core';
import { Observable, interval, switchMap, takeWhile, startWith } from 'rxjs';
import { ApiService } from './api.service';
import { ImportRun } from '../models/import-run.model';

@Injectable({ providedIn: 'root' })
export class ImportService {
  constructor(private api: ApiService) {}

  upload(files: File[]): Observable<ImportRun[]> {
    const form = new FormData();
    files.forEach(f => form.append('files', f, f.name));
    return this.api.postForm<ImportRun[]>('/imports', form);
  }

  getRun(id: number): Observable<ImportRun> {
    return this.api.get<ImportRun>(`/imports/${id}`);
  }

  pollRun(id: number): Observable<ImportRun> {
    return interval(1500).pipe(
      startWith(0),
      switchMap(() => this.getRun(id)),
      takeWhile(run => run.status === 'processing', true)
    );
  }

  listRuns(): Observable<{ items: ImportRun[]; total: number }> {
    return this.api.get('/imports');
  }

  deleteAll(): Observable<{ transactions_deleted: number; runs_deleted: number }> {
    return this.api.delete('/imports/all');
  }
}
