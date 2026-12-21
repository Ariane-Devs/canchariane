import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BusinessHourItem, BusinessHoursAdminResponse } from '../../services/club-admin.service';
import { KIconComponent } from '../../../../shared/ui/k-icon.component';
import { KSwitchComponent } from '../../../../shared/ui/k-switch.component';

interface DayConfig {
  weekday: number;
  name: string;
  shortName: string;
  isOpen: boolean;
  opens_at: string;
  closes_at: string;
  closes_next_day: boolean;
}

const DEFAULT_DAYS: { weekday: number; name: string; shortName: string }[] = [
  { weekday: 0, name: 'Lunes', shortName: 'Lun' },
  { weekday: 1, name: 'Martes', shortName: 'Mar' },
  { weekday: 2, name: 'Miércoles', shortName: 'Mié' },
  { weekday: 3, name: 'Jueves', shortName: 'Jue' },
  { weekday: 4, name: 'Viernes', shortName: 'Vie' },
  { weekday: 5, name: 'Sábado', shortName: 'Sáb' },
  { weekday: 6, name: 'Domingo', shortName: 'Dom' }
];

@Component({
  selector: 'app-club-business-hours-manager',
  standalone: true,
  imports: [FormsModule, KIconComponent, KSwitchComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <section class="rounded-lg border border-line bg-surface-raised p-3 lg:p-5" aria-labelledby="horario-titulo">
      <h2 id="horario-titulo" class="m-0 text-title font-bold">Horario de atención</h2>
      <p class="m-0 text-label text-ink-muted">Las horas fuera de este horario no se muestran a los jugadores. Abrir o cerrar un día se guarda de inmediato.</p>

      <ul class="m-0 mt-2 list-none p-0">
        @for (d of days(); track d.weekday; let i = $index) {
          <li class="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line-subtle py-3">
            <k-switch [checked]="d.isOpen" [label]="(d.isOpen ? 'Cerrar el ' : 'Abrir el ') + d.name.toLowerCase()" (toggled)="toggleDayOpen(i)" />
            <span class="min-w-24 flex-1 text-body-strong sm:flex-none">{{ d.name }}</span>

            @if (d.isOpen) {
              <div class="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto sm:justify-end">
                <input class="k-input w-36" type="time" [attr.aria-label]="'Abre el ' + d.name.toLowerCase()" [(ngModel)]="d.opens_at" [name]="'abre' + d.weekday" (ngModelChange)="onTimeChanged()" />
                <span class="text-ink-muted" aria-hidden="true">a</span>
                <input class="k-input w-36" type="time" [attr.aria-label]="'Cierra el ' + d.name.toLowerCase()" [(ngModel)]="d.closes_at" [name]="'cierra' + d.weekday" (ngModelChange)="onTimeChanged()" />
                <label class="flex min-h-10 lg:min-h-11 items-center gap-2 text-label text-ink-muted">
                  <input class="size-5 accent-brand-600" type="checkbox" [name]="'madrugada' + d.weekday" [(ngModel)]="d.closes_next_day" (ngModelChange)="onTimeChanged()" />
                  Cierra pasada la medianoche
                </label>
              </div>
            } @else {
              <span class="ml-auto text-body text-ink-muted">Cerrado</span>
            }
          </li>
        }
      </ul>

      <div class="mt-2 flex flex-wrap items-center gap-2 border-t border-line-subtle pt-3">
        <button type="button" class="k-btn k-btn--ghost" (click)="copyMondayToAll()">Copiar el horario del lunes</button>
        <button type="button" class="k-btn k-btn--ghost" (click)="setWeekdaysOnly()">Solo lunes a viernes</button>
        <button type="button" class="k-btn k-btn--ghost" (click)="setAllDaysOpen(true)">Abrir los 7 días</button>
        <button type="button" class="k-btn k-btn--secondary ml-auto" [disabled]="!hasPendingChanges() || isSaving" (click)="saveHours()">
          <k-icon name="check" /> {{ isSaving ? 'Guardando…' : 'Guardar horarios' }}
        </button>
      </div>
      @if (hasPendingChanges()) {
        <p class="k-alert k-alert--warning mb-0 mt-3"><k-icon name="circle-alert" /> <span>Tienes cambios de horario sin guardar.</span></p>
      }
    </section>
  `
})
export class ClubBusinessHoursManagerComponent implements OnChanges {
  @Input() hours: BusinessHoursAdminResponse[] = [];
  @Input() isSaving = false;
  @Output() save = new EventEmitter<BusinessHourItem[]>();

  readonly hasPendingChanges = signal<boolean>(false);

  readonly days = signal<DayConfig[]>(
    DEFAULT_DAYS.map((d) => ({
      weekday: d.weekday,
      name: d.name,
      shortName: d.shortName,
      isOpen: true,
      opens_at: '06:00',
      closes_at: '23:00',
      closes_next_day: false
    }))
  );

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['hours'] && this.hours) {
      this.syncWithBackendHours(this.hours);
    }
  }

  openDaysCount(): number {
    return this.days().filter((d) => d.isOpen).length;
  }

  syncWithBackendHours(backendHours: BusinessHoursAdminResponse[]): void {
    this.hasPendingChanges.set(false);
    this.days.set(
      DEFAULT_DAYS.map((d) => {
        const match = backendHours.find((h) => h.weekday === d.weekday);
        return match
          ? {
              ...d,
              isOpen: true,
              opens_at: match.opens_at.slice(0, 5),
              closes_at: match.closes_at.slice(0, 5),
              closes_next_day: match.closes_next_day
            }
          : { ...d, isOpen: false, opens_at: '06:00', closes_at: '23:00', closes_next_day: false };
      })
    );
  }

  toggleDayOpen(idx: number): void {
    const current = [...this.days()];
    current[idx] = { ...current[idx], isOpen: !current[idx].isOpen };
    this.days.set(current);
    // Al abrir o cerrar un día se guarda enseguida.
    this.saveHours();
  }

  onTimeChanged(): void {
    this.hasPendingChanges.set(true);
    this.days.set([...this.days()]);
  }

  copyMondayToAll(): void {
    const monday = this.days().find((d) => d.weekday === 0);
    if (!monday) return;
    this.hasPendingChanges.set(true);
    this.days.set(
      this.days().map((d) =>
        d.isOpen && d.weekday !== 0
          ? { ...d, opens_at: monday.opens_at, closes_at: monday.closes_at, closes_next_day: monday.closes_next_day }
          : d
      )
    );
  }

  setAllDaysOpen(open: boolean): void {
    this.hasPendingChanges.set(true);
    this.days.set(
      this.days().map((d) => ({ ...d, isOpen: open, opens_at: d.opens_at || '06:00', closes_at: d.closes_at || '23:00' }))
    );
  }

  setWeekdaysOnly(): void {
    this.hasPendingChanges.set(true);
    this.days.set(this.days().map((d) => ({ ...d, isOpen: d.weekday >= 0 && d.weekday <= 4 })));
  }

  saveHours(): void {
    this.hasPendingChanges.set(false);
    // Solo se envían los días abiertos.
    const payload: BusinessHourItem[] = this.days()
      .filter((d) => d.isOpen)
      .map((d) => ({
        weekday: d.weekday,
        opens_at: d.opens_at.length === 5 ? `${d.opens_at}:00` : d.opens_at,
        closes_at: d.closes_at.length === 5 ? `${d.closes_at}:00` : d.closes_at,
        closes_next_day: d.closes_next_day
      }));
    this.save.emit(payload);
  }
}
