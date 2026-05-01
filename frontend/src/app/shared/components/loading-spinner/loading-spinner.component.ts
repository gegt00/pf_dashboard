import { Component } from '@angular/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

@Component({
  selector: 'app-loading-spinner',
  standalone: true,
  imports: [MatProgressSpinnerModule],
  template: `
    <div style="display:flex;justify-content:center;padding:48px">
      <mat-spinner diameter="48"/>
    </div>
  `,
})
export class LoadingSpinnerComponent {}
