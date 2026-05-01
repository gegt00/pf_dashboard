import { Component, Input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { CurrencyPipe, PercentPipe, NgClass } from '@angular/common';

@Component({
  selector: 'app-kpi-card',
  standalone: true,
  imports: [MatCardModule, MatIconModule, CurrencyPipe, PercentPipe, NgClass],
  template: `
    <mat-card>
      <mat-card-content style="padding:16px">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div>
            <div style="font-size:13px;color:#666;margin-bottom:4px">{{ label }}</div>
            <div [ngClass]="colorClass" style="font-size:28px;font-weight:500">
              @if (isPercent) {
                {{ value | percent:'1.1-1' }}
              } @else {
                {{ value | currency:'EUR':'symbol':'1.2-2':'it' }}
              }
            </div>
          </div>
          <mat-icon [style.color]="iconColor" style="font-size:40px;width:40px;height:40px">{{ icon }}</mat-icon>
        </div>
      </mat-card-content>
    </mat-card>
  `,
})
export class KpiCardComponent {
  @Input() label = '';
  @Input() value: number | null = null;
  @Input() icon = 'euro';
  @Input() iconColor = '#1565c0';
  @Input() colorClass = '';
  @Input() isPercent = false;
}
