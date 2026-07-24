import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'llp-stat-card',
  standalone: true,
  template: `
    <div class="stat-card">
      <span class="stat-card__label">{{ label }}</span>
      <span class="stat-card__value">{{ value }}</span>
      @if (sublabel) {
        <span class="stat-card__sublabel">{{ sublabel }}</span>
      }
    </div>
  `,
  styles: [
    `
      .stat-card {
        display: flex;
        flex-direction: column;
        gap: var(--llp-space-1);
        padding: var(--llp-space-4);
        background: var(--llp-color-surface);
        border: 1px solid var(--llp-color-border);
        border-radius: var(--llp-radius-md);
      }
      .stat-card__label {
        font-size: 0.8rem;
        color: var(--llp-color-text-muted);
      }
      .stat-card__value {
        font-size: 1.75rem;
        font-weight: 700;
      }
      .stat-card__sublabel {
        font-size: 0.75rem;
        color: var(--llp-color-text-muted);
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatCardComponent {
  @Input({ required: true }) label!: string;
  @Input({ required: true }) value!: string | number;
  @Input() sublabel?: string;
}
