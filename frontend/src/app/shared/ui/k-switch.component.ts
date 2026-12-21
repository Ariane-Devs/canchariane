import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { KIconComponent } from './k-icon.component';

/** Interruptor accesible. El estado se ve en el ícono de la perilla (chulo o X), no solo en el color. */
@Component({
  selector: 'k-switch',
  standalone: true,
  imports: [KIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex' },
  template: `
    <button
      type="button"
      role="switch"
      class="relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
      [class]="checked() ? 'bg-brand-600' : 'bg-line-strong'"
      [attr.aria-checked]="checked()"
      [attr.aria-label]="label()"
      (click)="toggled.emit()"
    >
      <span
        class="absolute left-1 flex size-6 items-center justify-center rounded-full bg-surface-raised shadow-sm transition-transform"
        [class]="checked() ? 'translate-x-6 text-brand-600' : 'text-ink-muted'"
      >
        <k-icon [name]="checked() ? 'check' : 'close'" [size]="14" [strokeWidth]="3" />
      </span>
    </button>
  `
})
export class KSwitchComponent {
  readonly checked = input.required<boolean>();
  readonly label = input.required<string>();
  readonly toggled = output<void>();
}
