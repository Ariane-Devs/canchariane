import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminCourt, AdminCourtCreate, PricingRuleSlot } from '../../services/club-admin.service';
import { courtParts, formatMoney } from '../../../../shared/format';
import { sportCategory, sportLabel } from '../../../../shared/sports';
import { KDrawerComponent } from '../../../../shared/ui/k-drawer.component';
import { KIconComponent } from '../../../../shared/ui/k-icon.component';

export interface CourtTimeSlotForm {
  id?: string;
  start: string;
  end: string;
  priceCop: number;
}

const SPORT_LABEL: Record<string, string> = {
  football: 'Fútbol',
  padel: 'Pádel',
  tennis: 'Tenis',
  pickleball: 'Pickleball',
  basketball: 'Baloncesto',
  volleyball: 'Voleibol',
  squash: 'Squash'
};

const SURFACE_LABEL: Record<string, string> = {
  synthetic_grass: 'Césped sintético',
  turf: 'Gramilla natural',
  clay: 'Polvo de ladrillo',
  hard_court: 'Pista dura / resina',
  wood: 'Madera / parquet',
  rubber: 'Poliuretano / caucho',
  sand: 'Arena'
};

@Component({
  selector: 'app-club-courts-manager',
  standalone: true,
  imports: [NgTemplateOutlet, FormsModule, KDrawerComponent, KIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="flex flex-col gap-3 lg:gap-4">
      <div class="flex items-center justify-between gap-3">
        <p class="m-0 text-body text-ink-muted">
          {{ courts().length }} {{ courts().length === 1 ? 'cancha' : 'canchas' }} · el interruptor activa o pausa las reservas.
        </p>
        <button type="button" class="k-btn k-btn--primary hidden lg:inline-flex" (click)="openCreate()"><k-icon name="plus" /> Agregar cancha</button>
      </div>

      @if (courts().length === 0) {
        <div class="flex flex-col items-center gap-3 rounded-lg border border-line bg-surface-raised px-4 py-4 lg:py-10 text-center">
          <span class="flex size-14 items-center justify-center rounded-full bg-surface-sunken text-ink-muted"><k-icon name="land-plot" [size]="28" /></span>
          <h2 class="m-0 text-title font-bold">Aún no tienes canchas</h2>
          <p class="m-0 max-w-[280px] text-body text-ink-muted">Agrega tu primera cancha para que los jugadores puedan reservarla.</p>
          <button type="button" class="k-btn k-btn--primary" (click)="openCreate()"><k-icon name="plus" /> Agregar cancha</button>
        </div>
      } @else {
        <div class="grid grid-cols-[minmax(0,1fr)] gap-3 lg:gap-4 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start">
          <!-- Tabla (escritorio) -->
          <div class="hidden overflow-hidden rounded-lg border border-line bg-surface-raised lg:block">
            <table class="w-full border-collapse text-left">
              <thead>
                <tr class="border-b border-line text-label text-ink-muted">
                  <th scope="col" class="px-4 py-3 font-semibold">Cancha</th>
                  <th scope="col" class="px-4 py-3 font-semibold">Deporte</th>
                  <th scope="col" class="px-4 py-3 font-semibold">Tarifa por hora</th>
                  <th scope="col" class="px-4 py-3 font-semibold">Recibe reservas</th>
                  <th scope="col" class="px-4 py-3"><span class="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                @for (court of courts(); track court.id) {
                  <tr class="border-b border-line-subtle last:border-b-0" [class]="selectedCourtId === court.id && showForm() ? 'bg-brand-50' : ''">
                    <td class="px-4 py-3">
                      <span class="block text-body-strong">{{ titleOf(court) }}</span>
                      @if (detailOf(court)) { <span class="block text-label text-ink-muted">{{ detailOf(court) }}</span> }
                    </td>
                    <td class="px-4 py-3 text-body">{{ sportText(court) }}</td>
                    <td class="px-4 py-3 text-body"><ng-container *ngTemplateOutlet="priceText; context: { $implicit: court }" /></td>
                    <td class="px-4 py-3"><ng-container *ngTemplateOutlet="activeSwitch; context: { $implicit: court }" /></td>
                    <td class="px-4 py-3 text-right">
                      <button type="button" class="k-btn k-btn--ghost" [attr.aria-label]="'Editar ' + court.name" (click)="openEdit(court)"><k-icon name="pencil" /> Editar</button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <!-- Tarjetas (celular) -->
          <ul class="m-0 flex list-none flex-col gap-3 p-0 lg:hidden">
            @for (court of courts(); track court.id) {
              <li class="k-club">
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0">
                    <p class="m-0 text-body-lg font-semibold">{{ titleOf(court) }} · {{ sportText(court) }}</p>
                    @if (detailOf(court)) { <p class="m-0 text-label text-ink-muted">{{ detailOf(court) }}</p> }
                  </div>
                  <ng-container *ngTemplateOutlet="activeSwitch; context: { $implicit: court }" />
                </div>
                <div class="flex items-center justify-between gap-3">
                  <p class="k-num m-0 font-display text-display-md uppercase"><ng-container *ngTemplateOutlet="priceText; context: { $implicit: court }" /></p>
                  <button type="button" class="k-btn k-btn--secondary" [attr.aria-label]="'Editar ' + court.name" (click)="openEdit(court)"><k-icon name="pencil" /> Editar</button>
                </div>
              </li>
            }
          </ul>

          @if (showForm() && isDesktop()) {
            <aside class="rounded-lg border border-line bg-surface-raised p-4 lg:p-5 lg:sticky lg:top-6" aria-label="Editar cancha">
              <h2 class="m-0 text-title font-bold">{{ isEditing() ? titleOf(editingCourt()!) : 'Nueva cancha' }}</h2>
              @if (isEditing() && detailOf(editingCourt()!)) { <p class="m-0 mb-3 text-label text-ink-muted">{{ detailOf(editingCourt()!) }}</p> }
              <ng-container *ngTemplateOutlet="courtForm" />
            </aside>
          }
        </div>
      }

      <button type="button" class="k-btn k-btn--primary w-full lg:hidden" (click)="openCreate()"><k-icon name="plus" /> Agregar cancha</button>
    </div>

    @if (showForm() && !isDesktop()) {
      <k-drawer [title]="isEditing() ? 'Editar cancha' : 'Nueva cancha'" (closed)="discard()">
        <ng-container *ngTemplateOutlet="courtForm" />
      </k-drawer>
    }

    <!-- Precio por hora (texto) -->
    <ng-template #priceText let-court>
      @if (court.pricing_rules && court.pricing_rules.length > 1) { Por franja } @else { {{ money(court.price_per_hour_cents) }} fija }
    </ng-template>

    <!-- Interruptor "Recibe reservas" -->
    <ng-template #activeSwitch let-court>
      <button
        type="button"
        role="switch"
        class="relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        [class]="court.is_active ? 'bg-brand-600' : 'bg-line-strong'"
        [attr.aria-checked]="court.is_active"
        [attr.aria-label]="(court.is_active ? 'Pausar reservas de ' : 'Recibir reservas en ') + court.name"
        (click)="toggleActive.emit(court)"
      >
        <span class="absolute left-1 flex size-6 items-center justify-center rounded-full bg-surface-raised text-brand-600 shadow-sm transition-transform" [class]="court.is_active ? 'translate-x-6' : ''">
          @if (court.is_active) { <k-icon name="check" [size]="14" [strokeWidth]="3" /> }
        </span>
      </button>
      <span class="sr-only">{{ court.is_active ? 'Recibe reservas' : 'Reservas pausadas' }}</span>
    </ng-template>

    <!-- Formulario de la cancha (panel o pantalla) -->
    <ng-template #courtForm>
      <form class="mt-3 flex flex-col gap-3 lg:gap-4" (ngSubmit)="submitForm()">
        <div class="k-field">
          <label class="k-label" for="cf-nombre">Nombre</label>
          <input id="cf-nombre" name="cfNombre" class="k-input" type="text" required placeholder="Ej: Cancha 1 (Pádel Panorámica)" [(ngModel)]="form.name" />
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="k-field">
            <label class="k-label" for="cf-deporte">Deporte</label>
            <select id="cf-deporte" name="cfDeporte" class="k-input" [(ngModel)]="form.sport" (ngModelChange)="onSportChange($event)">
              @for (s of sportOptions(); track s.value) { <option [value]="s.value">{{ s.label }}</option> }
            </select>
          </div>
          <div class="k-field">
            <label class="k-label" for="cf-superficie">Superficie</label>
            <select id="cf-superficie" name="cfSuperficie" class="k-input" [(ngModel)]="form.surface">
              @for (s of surfaceOptions(); track s.value) { <option [value]="s.value">{{ s.label }}</option> }
            </select>
          </div>
        </div>

        <div class="grid grid-cols-[minmax(0,1fr)_96px] gap-3">
          <div class="k-field">
            <label class="k-label" for="cf-formato">Formato de juego</label>
            <select id="cf-formato" name="cfFormato" class="k-input" [(ngModel)]="form.player_format">
              @for (f of formatOptions(); track f.value) { <option [value]="f.value">{{ f.label }}</option> }
            </select>
          </div>
          <div class="k-field">
            <label class="k-label" for="cf-orden">Orden</label>
            <input id="cf-orden" name="cfOrden" class="k-input" type="number" min="1" [(ngModel)]="form.position" />
          </div>
        </div>

        <div class="flex flex-wrap gap-x-6 gap-y-1">
          <label class="flex min-h-10 lg:min-h-11 items-center gap-3 text-body"><input class="size-5 accent-brand-600" type="checkbox" name="cfTechada" [(ngModel)]="form.is_covered" /> Techada</label>
          <label class="flex min-h-10 lg:min-h-11 items-center gap-3 text-body"><input class="size-5 accent-brand-600" type="checkbox" name="cfLuz" [(ngModel)]="form.has_lighting" /> Con iluminación</label>
        </div>

        <div class="k-field">
          <span class="k-label">Tarifa</span>
          <div class="k-seg w-fit" role="group" aria-label="Tipo de tarifa">
            <button type="button" class="px-4" [attr.aria-selected]="pricingMode === 'fixed'" (click)="pricingMode = 'fixed'">Precio fijo</button>
            <button type="button" class="px-4" [attr.aria-selected]="pricingMode === 'tiered'" (click)="pricingMode = 'tiered'">Por franja horaria</button>
          </div>
        </div>

        @if (pricingMode === 'fixed') {
          <div class="k-field">
            <label class="k-label" for="cf-precio">Precio por hora</label>
            <div class="k-input flex items-center gap-2 text-ink-muted focus-within:outline-3 focus-within:outline-brand-600">
              $ <input id="cf-precio" name="cfPrecio" class="min-w-0 flex-1 bg-transparent text-ink outline-none" type="number" min="0" step="1000" required [(ngModel)]="courtPriceCop" />
            </div>
            <span class="k-help">El mismo precio todo el día. Los valores de 30 o 90 minutos se calculan proporcionalmente.</span>
          </div>
        } @else {
          <div class="flex flex-col gap-3">
            @for (slot of courtTimeSlots; track $index; let i = $index) {
              <div class="grid grid-cols-2 gap-2">
                <div class="k-field">
                  <label class="k-label" [for]="'cf-desde-' + i">Desde</label>
                  <input [id]="'cf-desde-' + i" [name]="'cfDesde' + i" class="k-input min-w-0" type="time" required [(ngModel)]="slot.start" />
                </div>
                <div class="k-field">
                  <label class="k-label" [for]="'cf-hasta-' + i">Hasta</label>
                  <input [id]="'cf-hasta-' + i" [name]="'cfHasta' + i" class="k-input min-w-0" type="time" required [(ngModel)]="slot.end" />
                </div>
                <div class="k-field col-span-2">
                  <label class="k-label" [for]="'cf-p-' + i">Precio por hora</label>
                  <div class="k-input flex items-center gap-1 text-ink-muted focus-within:outline-3 focus-within:outline-brand-600">
                    $ <input [id]="'cf-p-' + i" [name]="'cfP' + i" class="min-w-0 flex-1 bg-transparent text-ink outline-none" type="number" min="0" step="1000" required [(ngModel)]="slot.priceCop" />
                  </div>
                </div>
                @if (courtTimeSlots.length > 1) {
                  <button type="button" class="k-btn k-btn--ghost col-span-2 w-fit text-cancelada-fg" (click)="removeTimeSlot(i)"><k-icon name="trash" [size]="18" /> Quitar franja {{ i + 1 }}</button>
                }
              </div>
            }
            <button type="button" class="k-btn k-btn--ghost w-fit" (click)="addTimeSlot()"><k-icon name="plus" /> Agregar franja</button>
          </div>
        }

        <div class="flex justify-end gap-2 pt-1">
          <button type="button" class="k-btn k-btn--secondary" (click)="discard()">Descartar</button>
          <button type="submit" class="k-btn k-btn--brand" [disabled]="!form.name.trim()"><k-icon name="check" /> {{ isEditing() ? 'Guardar cambios' : 'Crear cancha' }}</button>
        </div>
      </form>
    </ng-template>
  `
})
export class ClubCourtsManagerComponent {
  readonly courts = input.required<AdminCourt[]>();
  readonly saveCourt = output<{ courtId?: string; data: AdminCourtCreate }>();
  readonly toggleActive = output<AdminCourt>();

  readonly money = formatMoney;
  readonly showForm = signal(false);
  readonly isEditing = signal(false);
  readonly isDesktop = signal(false);
  selectedCourtId: string | null = null;
  readonly editingCourt = computed(() => this.courts().find((c) => c.id === this.editingId()) ?? null);
  private readonly editingId = signal<string | null>(null);

  readonly sports = Object.entries(SPORT_LABEL).map(([value, label]) => ({ value, label }));
  readonly surfaces = Object.entries(SURFACE_LABEL).map(([value, label]) => ({ value, label }));
  readonly formats = [
    { group: 'futbol', value: '5x5', label: 'Fútbol 5 / micro (5 vs 5)' },
    { group: 'futbol', value: '6x6', label: 'Fútbol 6 (6 vs 6)' },
    { group: 'futbol', value: '7x7', label: 'Fútbol 7 (7 vs 7)' },
    { group: 'futbol', value: '8x8', label: 'Fútbol 8 (8 vs 8)' },
    { group: 'futbol', value: '9x9', label: 'Fútbol 9 (9 vs 9)' },
    { group: 'futbol', value: '11x11', label: 'Fútbol 11 (11 vs 11)' },
    { group: 'raqueta', value: 'doubles', label: 'Dobles (4 jugadores)' },
    { group: 'raqueta', value: 'singles', label: 'Individual (2 jugadores)' },
    { group: 'otros', value: '3x3', label: '3 vs 3 (media cancha)' },
    { group: 'otros', value: '2x2', label: '2 vs 2 (vóley playa)' },
    { group: 'otros', value: '6x6', label: '6 vs 6 (vóley sala)' },
    { group: 'otros', value: 'custom', label: 'Formato libre' }
  ];

  courtPriceCop = 65000;
  pricingMode: 'fixed' | 'tiered' = 'fixed';
  courtTimeSlots: CourtTimeSlotForm[] = [];
  form: AdminCourtCreate = this.blankForm(1);

  constructor() {
    const query = window.matchMedia('(min-width: 1024px)');
    this.isDesktop.set(query.matches);
    const listener = (e: MediaQueryListEvent) => this.isDesktop.set(e.matches);
    query.addEventListener('change', listener);
    inject(DestroyRef).onDestroy(() => query.removeEventListener('change', listener));
  }

  private blankForm(position: number): AdminCourtCreate {
    return {
      name: '',
      sport: 'football',
      surface: 'synthetic_grass',
      player_format: '5x5',
      is_covered: false,
      has_lighting: true,
      position
    };
  }

  titleOf(court: AdminCourt): string {
    return courtParts(court.name).title;
  }

  detailOf(court: AdminCourt): string {
    return courtParts(court.name).detail;
  }

  /** "Fútbol 5", "Pádel"… para la tabla. Acepta "football", "football5", "futbol"… */
  sportText(court: AdminCourt): string {
    if (sportCategory(court.sport) === 'futbol') {
      const players = court.sport.match(/\d+/)?.[0] ?? court.player_format.match(/^(\d+)x\d+$/)?.[1];
      return players ? `Fútbol ${players}` : 'Fútbol';
    }
    return sportLabel(court.sport);
  }

  /** Opciones del selector; si la cancha trae un valor antiguo, se conserva para no perderlo al guardar. */
  private withCurrent(base: { value: string; label: string }[], current: string, label: string) {
    return !current || base.some((o) => o.value === current) ? base : [...base, { value: current, label }];
  }

  sportOptions() {
    return this.withCurrent(this.sports, this.form.sport, sportLabel(this.form.sport));
  }

  surfaceOptions() {
    return this.withCurrent(this.surfaces, this.form.surface, this.form.surface);
  }

  formatOptions() {
    return this.withCurrent(this.formats, this.form.player_format, this.form.player_format);
  }

  onSportChange(sport: string): void {
    const fmt = this.form.player_format;
    if (sport === 'football') {
      if (!['5x5', '6x6', '7x7', '8x8', '9x9', '11x11'].includes(fmt)) this.form.player_format = '5x5';
      if (this.form.surface !== 'synthetic_grass' && this.form.surface !== 'turf') this.form.surface = 'synthetic_grass';
    } else if (sport === 'padel' || sport === 'pickleball') {
      if (!['doubles', 'singles'].includes(fmt)) this.form.player_format = 'doubles';
    } else if (sport === 'tennis') {
      if (!['doubles', 'singles'].includes(fmt)) this.form.player_format = 'singles';
    } else if (sport === 'basketball') {
      if (!['3x3', '5x5'].includes(fmt)) this.form.player_format = '5x5';
      this.form.surface = 'hard_court';
    } else if (sport === 'volleyball') {
      if (!['2x2', '6x6'].includes(fmt)) this.form.player_format = '6x6';
    }
  }

  private defaultTiers(): CourtTimeSlotForm[] {
    return [
      { start: '06:00', end: '17:00', priceCop: 50000 },
      { start: '17:00', end: '23:59', priceCop: 75000 }
    ];
  }

  openCreate(): void {
    this.isEditing.set(false);
    this.selectedCourtId = null;
    this.editingId.set(null);
    this.pricingMode = 'fixed';
    this.courtPriceCop = 65000;
    this.courtTimeSlots = this.defaultTiers();
    this.form = this.blankForm(this.courts().length + 1);
    this.showForm.set(true);
  }

  openEdit(court: AdminCourt): void {
    this.isEditing.set(true);
    this.selectedCourtId = court.id;
    this.editingId.set(court.id);
    this.courtPriceCop = court.price_per_hour_cents ? Math.round(court.price_per_hour_cents / 100) : 65000;
    if (court.pricing_rules && court.pricing_rules.length > 1) {
      this.pricingMode = 'tiered';
      this.courtTimeSlots = court.pricing_rules.map((r) => ({
        id: r.id,
        start: r.start_time,
        end: r.end_time,
        priceCop: Math.round(r.price_cents / 100)
      }));
    } else {
      this.pricingMode = 'fixed';
      this.courtTimeSlots = this.defaultTiers();
    }
    this.form = {
      name: court.name,
      sport: court.sport,
      surface: court.surface,
      player_format: court.player_format,
      is_covered: court.is_covered,
      has_lighting: court.has_lighting,
      position: court.position
    };
    this.showForm.set(true);
  }

  discard(): void {
    this.showForm.set(false);
  }

  addTimeSlot(): void {
    const last = this.courtTimeSlots[this.courtTimeSlots.length - 1];
    this.courtTimeSlots.push({
      start: last ? last.end : '17:00',
      end: '23:59',
      priceCop: (last ? last.priceCop : 65000) + 10000
    });
  }

  removeTimeSlot(index: number): void {
    if (this.courtTimeSlots.length > 1) this.courtTimeSlots.splice(index, 1);
  }

  submitForm(): void {
    if (!this.form.name.trim()) return;
    const rules: PricingRuleSlot[] =
      this.pricingMode === 'tiered'
        ? this.courtTimeSlots.map((s) => ({
            start_time: s.start,
            end_time: s.end,
            price_cents: Math.round(Number(s.priceCop) * 100),
            weekday_mask: 127
          }))
        : [];
    const basePrice =
      this.pricingMode === 'tiered' && rules.length > 0 ? rules[0].price_cents : Math.round(Number(this.courtPriceCop) * 100);

    this.saveCourt.emit({
      courtId: this.selectedCourtId ?? undefined,
      data: { ...this.form, name: this.form.name.trim(), price_per_hour_cents: basePrice, pricing_rules: rules }
    });
    this.showForm.set(false);
  }
}
