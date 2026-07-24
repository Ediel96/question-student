import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/** Shared loading/empty/error state placeholder used across feature screens. */
@Component({
  selector: 'llp-empty-state',
  standalone: true,
  imports: [MatIconModule],
  template: `
    <div class="empty-state" role="status">
      <mat-icon aria-hidden="true">{{ icon }}</mat-icon>
      <p class="empty-state__title">{{ title }}</p>
      @if (message) {
        <p class="empty-state__message">{{ message }}</p>
      }
      <ng-content></ng-content>
    </div>
  `,
  styles: [
    `
      .empty-state {
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: var(--llp-space-2);
        padding: var(--llp-space-8) var(--llp-space-4);
        color: var(--llp-color-text-muted);
      }
      .empty-state__title {
        font-weight: 600;
        color: var(--llp-color-text);
        margin: 0;
      }
      .empty-state__message {
        margin: 0;
        max-width: 32ch;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmptyStateComponent {
  @Input() icon = 'info';
  @Input({ required: true }) title!: string;
  @Input() message?: string;
}
