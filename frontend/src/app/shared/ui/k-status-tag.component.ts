import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IconName } from './icons';
import { KIconComponent } from './k-icon.component';

export type KStatus =
  | 'apartada'
  | 'confirmada'
  | 'completada'
  | 'noasistio'
  | 'cancelada'
  | 'pendiente'
  | 'pagado';

const STATUS_VIEW: Record<KStatus, { label: string; icon: IconName }> = {
  apartada: { label: 'Apartada', icon: 'hourglass' },
  confirmada: { label: 'Confirmada', icon: 'check' },
  completada: { label: 'Completada', icon: 'check-check' },
  noasistio: { label: 'No asistió', icon: 'circle-slash' },
  cancelada: { label: 'Cancelada', icon: 'circle-x' },
  pendiente: { label: 'Pago pendiente', icon: 'clock' },
  pagado: { label: 'Pagado', icon: 'check' }
};

/** Estado de una reserva o de su pago. Siempre ícono + texto, nunca solo color. */
@Component({
  selector: 'k-status-tag',
  standalone: true,
  imports: [KIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="k-tag" [class]="'k-tag--' + status()">
      <k-icon [name]="view().icon" [size]="14" [strokeWidth]="2.4" />
      {{ label() ?? view().label }}
    </span>
  `
})
export class KStatusTagComponent {
  readonly status = input.required<KStatus>();
  /** Texto distinto al predeterminado (por ejemplo "Expirada"). */
  readonly label = input<string | null>(null);
  protected readonly view = computed(() => STATUS_VIEW[this.status()]);
}
