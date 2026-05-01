import { Component, inject, signal } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatMenuModule } from '@angular/material/menu';
import {
  TabSettingsDialogComponent,
  NavItem,
} from './shared/components/tab-settings-dialog/tab-settings-dialog.component';
import { ThemeService, THEMES } from './core/services/theme.service';

const DEFAULT_TABS: NavItem[] = [
  { id: 'dashboard',    label: 'Dashboard',       icon: 'dashboard',     path: '/dashboard' },
  { id: 'transactions', label: 'Transazioni',      icon: 'list',          path: '/transactions' },
  { id: 'savings',      label: 'Risparmi',         icon: 'savings',       path: '/savings' },
  { id: 'planning',     label: 'Pianificazione',   icon: 'event_note',    path: '/planning' },
  { id: 'categories',   label: 'Categorie',        icon: 'category',      path: '/categories' },
  { id: 'import',       label: 'Importa',          icon: 'upload_file',   path: '/import' },
];

const STORAGE_KEY = 'pf-nav-order';

function loadOrder(): NavItem[] {
  try {
    const saved: string[] = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    if (!saved.length) return DEFAULT_TABS;
    const map = new Map(DEFAULT_TABS.map(t => [t.id, t]));
    const ordered = saved.map(id => map.get(id)).filter(Boolean) as NavItem[];
    const missing = DEFAULT_TABS.filter(t => !saved.includes(t.id));
    return [...ordered, ...missing];
  } catch {
    return DEFAULT_TABS;
  }
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet, RouterLink, RouterLinkActive,
    MatToolbarModule, MatButtonModule, MatIconModule,
    MatTooltipModule, MatDialogModule, MatMenuModule,
  ],
  template: `
    <mat-toolbar color="primary">
      <mat-icon>account_balance_wallet</mat-icon>
      <span style="margin-left:8px;font-weight:500">Personal Finance</span>
      <span style="flex:1"></span>
      @for (item of navItems(); track item.id) {
        <a mat-button [routerLink]="item.path" routerLinkActive="active-link">
          <mat-icon>{{ item.icon }}</mat-icon> {{ item.label }}
        </a>
      }

      <!-- Theme picker -->
      <button mat-icon-button matTooltip="Cambia tema" [matMenuTriggerFor]="themeMenu">
        <mat-icon>palette</mat-icon>
      </button>
      <mat-menu #themeMenu="matMenu" xPosition="before">
        @for (t of themes; track t.id) {
          <button mat-menu-item (click)="themeService.apply(t.id)">
            <span class="swatch" [style.background]="t.swatch"></span>
            {{ t.label }}
            @if (themeService.activeId() === t.id) {
              <mat-icon style="margin-left:auto;font-size:18px;color:#4caf50">check</mat-icon>
            }
          </button>
        }
      </mat-menu>

      <!-- Tab order -->
      <button mat-icon-button matTooltip="Ordina schede" (click)="openSettings()">
        <mat-icon>tune</mat-icon>
      </button>
    </mat-toolbar>

    <main>
      <router-outlet />
    </main>
  `,
  styles: [`
    .active-link { background: rgba(255,255,255,0.15); border-radius: 4px; }
    a { text-decoration: none; margin-left: 4px; }
    main { min-height: calc(100vh - 64px); }
    .swatch {
      display: inline-block; width: 14px; height: 14px;
      border-radius: 50%; margin-right: 10px;
      vertical-align: middle; border: 1px solid rgba(0,0,0,0.15);
    }
  `],
})
export class AppComponent {
  private dialog = inject(MatDialog);
  themeService   = inject(ThemeService);
  themes         = THEMES;
  navItems       = signal<NavItem[]>(loadOrder());

  openSettings() {
    const ref = this.dialog.open(TabSettingsDialogComponent, {
      data: { items: this.navItems() },
      width: '380px',
    });
    ref.afterClosed().subscribe((result: NavItem[] | undefined) => {
      if (result) {
        this.navItems.set(result);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(result.map(t => t.id)));
      }
    });
  }
}
