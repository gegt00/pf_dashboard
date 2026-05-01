import { Injectable, signal } from '@angular/core';

export interface ThemeOption {
  id:    string;
  label: string;
  class: string;   // CSS class applied to <body>, '' = default
  swatch: string;  // primary colour for the swatch circle
}

export const THEMES: ThemeOption[] = [
  { id: 'indigo',  label: 'Classico',  class: '',             swatch: '#3f51b5' },
  { id: 'purple',  label: 'Moderno',   class: 'theme-purple', swatch: '#673ab7' },
  { id: 'teal',    label: 'Teal',      class: 'theme-teal',   swatch: '#009688' },
  { id: 'dark',    label: 'Scuro',     class: 'theme-dark',   swatch: '#546e7a' },
];

const STORAGE_KEY = 'pf-theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private _activeId = signal<string>('indigo');
  readonly activeId = this._activeId.asReadonly();

  constructor() {
    const saved = localStorage.getItem(STORAGE_KEY) ?? 'indigo';
    this.apply(saved);
  }

  apply(id: string) {
    const theme = THEMES.find(t => t.id === id) ?? THEMES[0];
    // Remove all theme classes, then add the new one
    THEMES.forEach(t => { if (t.class) document.body.classList.remove(t.class); });
    if (theme.class) document.body.classList.add(theme.class);
    this._activeId.set(theme.id);
    localStorage.setItem(STORAGE_KEY, theme.id);
  }
}
