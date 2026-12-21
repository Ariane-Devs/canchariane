import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Símbolo de Kancha (K en cursiva cruzada por la línea de medio campo) y, opcional, el nombre. */
@Component({
  selector: 'k-logo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex items-center gap-2' },
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 48 48" aria-hidden="true">
      @if (inverted()) {
        <rect width="48" height="48" rx="10" fill="#96C8DB" />
        <path d="M4 24h40" stroke="#1E4FE0" stroke-opacity=".35" stroke-width="1.5" />
        <path d="M14 10h7l-4 28h-7z" fill="#1E4FE0" />
        <path d="M37 10 20 24.5M22.5 22.5 33 38" fill="none" stroke="#1E4FE0" stroke-width="6.5" />
      } @else {
        <rect width="48" height="48" rx="10" fill="#1E4FE0" />
        <path d="M4 24h40" stroke="#FFFFFF" stroke-opacity=".35" stroke-width="1.5" />
        <path d="M14 10h7l-4 28h-7z" fill="#96C8DB" />
        <path d="M37 10 20 24.5M22.5 22.5 33 38" fill="none" stroke="#96C8DB" stroke-width="6.5" />
      }
    </svg>
    @if (wordmark()) {
      <span
        class="font-display text-display-md font-extrabold! italic uppercase leading-none tracking-[0.01em]"
        [class.text-brand-600]="!inverted()"
        [class.text-on-brand]="inverted()"
        >Kancha</span
      >
    }
  `
})
export class KLogoComponent {
  readonly size = input(28);
  readonly wordmark = input(true);
  /** Sobre fondo azul de marca: cuadro celeste y K azul. */
  readonly inverted = input(false);
}
