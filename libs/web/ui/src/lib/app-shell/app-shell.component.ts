import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { map } from 'rxjs';
import type { UserRole } from '@language-learning-platform/shared-models';

export interface NavItem {
  label: string;
  path: string;
  icon: string;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    path: '/dashboard',
    icon: 'dashboard',
    roles: ['STUDENT'],
  },
  { label: 'Study today', path: '/study', icon: 'school', roles: ['STUDENT'] },
  {
    label: 'Vocabulary',
    path: '/vocabulary',
    icon: 'menu_book',
    roles: ['STUDENT'],
  },
  {
    label: 'Progress',
    path: '/progress',
    icon: 'insights',
    roles: ['STUDENT'],
  },
  { label: 'Goals', path: '/goals', icon: 'flag', roles: ['STUDENT'] },
  {
    label: 'Languages',
    path: '/languages',
    icon: 'translate',
    roles: ['STUDENT'],
  },
  {
    label: 'Workspace',
    path: '/workspace',
    icon: 'workspaces',
    roles: ['TEACHER', 'ADMIN'],
  },
  {
    label: 'Profile',
    path: '/profile',
    icon: 'person',
    roles: ['STUDENT', 'TEACHER', 'ADMIN'],
  },
];

@Component({
  selector: 'llp-app-shell',
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    MatSidenavModule,
    MatToolbarModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
  ],
  templateUrl: './app-shell.component.html',
  styleUrl: './app-shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppShellComponent {
  private readonly breakpointObserver = inject(BreakpointObserver);

  @Input() displayName: string | null = null;
  @Input() role: UserRole = 'STUDENT';
  @Input() theme: 'light' | 'dark' = 'light';
  @Output() readonly logout = new EventEmitter<void>();
  @Output() readonly themeToggle = new EventEmitter<void>();

  protected get navItems(): NavItem[] {
    return NAV_ITEMS.filter((item) => item.roles.includes(this.role));
  }
  protected readonly isMobile = toSignal(
    this.breakpointObserver
      .observe(Breakpoints.Handset)
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );
  protected readonly sidenavOpen = signal(false);

  toggleSidenav(): void {
    this.sidenavOpen.update((open) => !open);
  }
}
