import {
  ChangeDetectionStrategy,
  Component,
  Input,
  OnChanges,
  OnInit,
  SimpleChanges,
  inject,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  AdminCourt,
  ClubAdminService,
  ClubOccupancyReport,
  ClubRevenueReport,
  DailyStoreSale
} from '../../services/club-admin.service';

import { courtParts, formatMoney, longDate, shortDate } from '../../../../shared/format';
import { sportLabel } from '../../../../shared/sports';
import { KIconComponent } from '../../../../shared/ui/k-icon.component';

export type StatsFilterPreset = 'today' | 'yesterday' | 'week' | 'month' | 'custom';

@Component({
  selector: 'app-club-stats-view',
  standalone: true,
  imports: [FormsModule, KIconComponent],
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-3 lg:gap-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p class="m-0 text-body text-ink-muted" aria-live="polite">{{ periodLabel() }} · {{ rangeText() }}@if (isLoading()) { · Actualizando… }</p>
        <div class="k-seg w-full sm:w-auto" role="group" aria-label="Periodo del reporte">
          @for (p of presets; track p.key) {
            <button type="button" class="sm:px-5" [attr.aria-selected]="selectedPreset() === p.key" (click)="setPreset(p.key)">{{ p.label }}</button>
          }
        </div>
      </div>

      @if (selectedPreset() === 'custom') {
        <form class="flex flex-wrap items-end gap-3 rounded-lg border border-line bg-surface-raised p-3 lg:p-4" (ngSubmit)="applyCustomFilter()">
          <div class="k-field">
            <label class="k-label" for="es-desde">Desde</label>
            <input id="es-desde" name="esDesde" class="k-input" type="date" [(ngModel)]="customStartDate" />
          </div>
          <div class="k-field">
            <label class="k-label" for="es-hasta">Hasta</label>
            <input id="es-hasta" name="esHasta" class="k-input" type="date" [(ngModel)]="customEndDate" />
          </div>
          <button type="submit" class="k-btn k-btn--brand">Ver reporte</button>
          @if (customError()) { <p class="k-error m-0 w-full" role="alert"><k-icon name="circle-alert" [size]="16" /> {{ customError() }}</p> }
        </form>
      }

      @if (!isLoading() && !revenueReport() && !occupancyReport()) {
        <p class="k-alert k-alert--warning m-0" role="alert">
          <k-icon name="wifi-off" />
          <span class="flex-1">No pudimos cargar el reporte de este periodo.</span>
          <button type="button" class="k-btn k-btn--secondary" (click)="loadReports()"><k-icon name="refresh" /> Reintentar</button>
        </p>
      }

      <!-- Cifras principales -->
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <section class="k-club" aria-label="Ingresos pagados">
          <p class="m-0 text-label text-ink-muted">Ingresos pagados</p>
          <p class="k-num m-0 font-display text-display-lg leading-none text-pagado-fg">{{ money(effectivePaidRevenueCents()) }}</p>
          <p class="m-0 text-label text-ink-muted">{{ effectivePaidBookingsCount() }} {{ effectivePaidBookingsCount() === 1 ? 'reserva pagada' : 'reservas pagadas' }}</p>
        </section>
        <section class="k-club" aria-label="Por cobrar">
          <p class="m-0 text-label text-ink-muted">Por cobrar</p>
          <p class="k-num m-0 font-display text-display-lg leading-none text-pendiente-fg">{{ money(effectivePendingRevenueCents()) }}</p>
          <p class="m-0 text-label text-ink-muted">{{ effectivePendingBookingsCount() }} {{ effectivePendingBookingsCount() === 1 ? 'reserva con pago pendiente' : 'reservas con pago pendiente' }}</p>
        </section>
        <section class="k-club" aria-label="Ocupación">
          <p class="m-0 text-label text-ink-muted">Ocupación</p>
          <p class="k-num m-0 font-display text-display-lg leading-none">{{ effectiveOccupancyPct() }}%</p>
          <p class="m-0 text-label text-ink-muted">Horas reservadas / horas abiertas</p>
        </section>
        <section class="k-club" aria-label="Reservas">
          <p class="m-0 text-label text-ink-muted">Reservas</p>
          <p class="k-num m-0 font-display text-display-lg leading-none">{{ effectiveBookingsCount() }}</p>
          <p class="m-0 text-label text-ink-muted">Sin contar canceladas</p>
        </section>
      </div>

      <div class="grid grid-cols-[minmax(0,1fr)] gap-3 lg:gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <!-- Ingresos por día -->
        <section class="rounded-lg border border-line bg-surface-raised p-3 lg:p-5" aria-labelledby="ing-dia">
          <h2 id="ing-dia" class="m-0 text-title font-bold">Ingresos por día</h2>
          <p class="m-0 text-label text-ink-muted">Reservas pagadas, en miles de pesos</p>
          @if (dailyBars().length < 2) {
            <p class="k-alert k-alert--info mb-0 mt-3 lg:mt-4"><k-icon name="info" /> <span>Elige Semana o Mes para ver los ingresos día por día.</span></p>
          } @else {
            <ol class="m-0 mt-3 lg:mt-4 flex h-48 list-none items-end gap-1 p-0">
              @for (bar of dailyBars(); track bar.date) {
                <li class="flex h-full flex-1 items-end" [attr.title]="dayText(bar.date) + ': ' + money(bar.cents)">
                  <span class="block w-full rounded-t-sm bg-brand-600" [style.height.%]="bar.pct"></span>
                  <span class="sr-only">{{ dayText(bar.date) }}: {{ money(bar.cents) }}</span>
                </li>
              }
            </ol>
            <p class="m-0 mt-2 flex justify-between text-caption text-ink-muted" aria-hidden="true">
              <span>{{ dayText(dailyBars()[0].date) }}</span>
              <span>{{ dayText(dailyBars()[dailyBars().length - 1].date) }}</span>
            </p>
          }
        </section>

        <!-- Ocupación por cancha -->
        <section class="rounded-lg border border-line bg-surface-raised p-3 lg:p-5" aria-labelledby="ocup-cancha">
          <h2 id="ocup-cancha" class="m-0 text-title font-bold">Ocupación por cancha</h2>
          <ul class="m-0 mt-2 list-none p-0">
            @for (c of courtPerformanceList(); track c.id) {
              <li class="border-t border-line-subtle py-3 first:border-t-0">
                <div class="flex items-baseline justify-between gap-3">
                  <span class="text-body-strong">{{ courtName(c.name) }} · {{ sportName(c.sport) }}@if (!c.is_active) { <span class="text-label font-normal text-ink-muted"> (pausada)</span> }</span>
                  <span class="k-num text-body text-ink-muted">{{ money(c.paid_revenue_cents) }} · <b class="text-ink">{{ c.occupancy_percentage }}%</b></span>
                </div>
                <div class="mt-2 h-2 overflow-hidden rounded-full bg-surface-sunken" role="img" [attr.aria-label]="'Ocupación de ' + c.occupancy_percentage + '%'">
                  <div class="h-full rounded-full bg-brand-600" [style.width.%]="c.occupancy_percentage"></div>
                </div>
              </li>
            } @empty {
              <li class="py-3 text-body text-ink-muted">Aún no hay canchas para mostrar.</li>
            }
          </ul>
        </section>
      </div>

      <!-- Tienda y cafetería -->
      <section class="max-w-3xl rounded-lg border border-line bg-surface-raised p-3 lg:p-5" aria-labelledby="tienda">
        <h2 id="tienda" class="m-0 text-title font-bold">Tienda y cafetería</h2>
        <p class="m-0 text-label text-ink-muted">Registra lo vendido al cierre del día.</p>

        <form class="mt-3 grid gap-3 sm:grid-cols-[160px_minmax(0,1fr)_minmax(0,1.2fr)_auto] sm:items-end" (ngSubmit)="submitStoreSale()">
          <div class="k-field">
            <label class="k-label" for="ti-fecha">Día</label>
            <input id="ti-fecha" name="tiFecha" class="k-input" type="date" required [(ngModel)]="saleDateInput" />
          </div>
          <div class="k-field">
            <label class="k-label" for="ti-valor">Total vendido</label>
            <div class="k-input flex items-center gap-2 text-ink-muted focus-within:outline-3 focus-within:outline-brand-600">
              $ <input id="ti-valor" name="tiValor" class="min-w-0 flex-1 bg-transparent text-ink outline-none" type="number" min="0" step="1000" required [(ngModel)]="saleAmountCop" />
            </div>
          </div>
          <div class="k-field">
            <label class="k-label" for="ti-notas">Notas (opcional)</label>
            <input id="ti-notas" name="tiNotas" class="k-input" type="text" placeholder="Ej: bebidas y snacks" [(ngModel)]="saleNotes" />
          </div>
          <button type="submit" class="k-btn k-btn--brand" [disabled]="isSavingSale() || saleAmountCop === null"><k-icon name="check" /> {{ isSavingSale() ? 'Guardando…' : 'Guardar' }}</button>
        </form>
        @if (saveSuccess()) { <p class="k-alert k-alert--success mb-0 mt-3" role="status"><k-icon name="check" /> <span>Guardamos el cierre del día.</span></p> }

        <ul class="m-0 mt-3 list-none p-0">
          @for (sale of storeSalesInPeriod(); track sale.id) {
            <li class="flex items-center justify-between gap-3 border-t border-line-subtle py-2.5">
              <span class="min-w-0">
                <span class="block text-body text-ink-muted">{{ saleDay(sale.sale_date) }}</span>
                @if (sale.notes) { <span class="block truncate text-label text-ink-muted">{{ sale.notes }}</span> }
              </span>
              <span class="flex items-center gap-2">
                <b class="k-num text-body">{{ money(sale.amount_cents) }}</b>
                <button type="button" class="k-btn k-btn--ghost k-btn--icon text-cancelada-fg" [attr.aria-label]="'Quitar el cierre del ' + saleDay(sale.sale_date)" (click)="deleteStoreSale(sale.id)"><k-icon name="trash" [size]="18" /></button>
              </span>
            </li>
          } @empty {
            <li class="border-t border-line-subtle py-3 text-body text-ink-muted">No hay cierres de tienda en este periodo.</li>
          }
        </ul>

        <dl class="m-0 mt-2 border-t border-line">
          <div class="flex justify-between gap-3 py-2"><dt class="text-body text-ink-muted">Tienda en el periodo</dt><dd class="k-num m-0 text-body-strong">{{ money(storeRevenueCents()) }}</dd></div>
          <div class="flex justify-between gap-3 py-2"><dt class="text-body text-ink-muted">Total en caja (canchas pagadas + tienda)</dt><dd class="k-num m-0 text-body-strong">{{ money(consolidatedPaidTotalCents()) }}</dd></div>
        </dl>
      </section>
    </div>
  `
})
export class ClubStatsViewComponent implements OnInit, OnChanges {
  private readonly adminService = inject(ClubAdminService);

  @Input() clubId: string | null = null;
  @Input({ required: true }) courts: AdminCourt[] = [];
  @Input({ required: true }) occupancyPct = 0;
  @Input({ required: true }) totalRevenueCents = 0;
  @Input({ required: true }) totalBookings = 0;

  readonly money = formatMoney;
  readonly customError = signal<string | null>(null);
  readonly presets: { key: StatsFilterPreset; label: string }[] = [
    { key: 'today', label: 'Hoy' },
    { key: 'yesterday', label: 'Ayer' },
    { key: 'week', label: 'Semana' },
    { key: 'month', label: 'Mes' },
    { key: 'custom', label: 'Otro' }
  ];

  // Filter state (Defaults to 'today')
  readonly selectedPreset = signal<StatsFilterPreset>('today');
  readonly startDate = signal<string>(this.getBogotaToday());
  readonly endDate = signal<string>(this.getBogotaToday());
  readonly isLoading = signal<boolean>(false);

  // Custom filter inputs
  customStartDate = this.getBogotaToday();
  customEndDate = this.getBogotaToday();

  // Reports data
  readonly revenueReport = signal<ClubRevenueReport | null>(null);
  readonly occupancyReport = signal<ClubOccupancyReport | null>(null);

  // Store sales data
  readonly storeSales = signal<DailyStoreSale[]>([]);
  readonly isSavingSale = signal<boolean>(false);
  readonly saveSuccess = signal<boolean>(false);

  saleDateInput = this.getBogotaToday();
  saleAmountCop: number | null = null;
  saleNotes = '';

  ngOnInit(): void {
    if (this.clubId) {
      this.loadStoreSales();
      this.setPreset('today');
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['clubId'] && this.clubId && !changes['clubId'].firstChange) {
      this.loadStoreSales();
      this.loadReports();
    }
  }

  // Preset switching logic
  setPreset(preset: StatsFilterPreset): void {
    this.selectedPreset.set(preset);
    const todayStr = this.getBogotaToday();

    if (preset === 'today') {
      this.startDate.set(todayStr);
      this.endDate.set(todayStr);
      this.loadReports();
    } else if (preset === 'yesterday') {
      const yesterdayStr = this.getYesterdayStr(todayStr);
      this.startDate.set(yesterdayStr);
      this.endDate.set(yesterdayStr);
      this.loadReports();
    } else if (preset === 'week') {
      const { start, end } = this.getThisWeekRange(todayStr);
      this.startDate.set(start);
      this.endDate.set(end);
      this.loadReports();
    } else if (preset === 'month') {
      const { start, end } = this.getThisMonthRange(todayStr);
      this.startDate.set(start);
      this.endDate.set(end);
      this.loadReports();
    } else if (preset === 'custom') {
      this.customStartDate = this.startDate();
      this.customEndDate = this.endDate();
    }
  }

  applyCustomFilter(): void {
    if (!this.customStartDate || !this.customEndDate) return;
    if (this.customEndDate < this.customStartDate) {
      this.customError.set('La fecha final no puede ser anterior a la inicial.');
      return;
    }
    this.customError.set(null);
    this.startDate.set(this.customStartDate);
    this.endDate.set(this.customEndDate);
    this.loadReports();
  }

  loadReports(): void {
    if (!this.clubId) return;
    this.isLoading.set(true);

    forkJoin({
      revenue: this.adminService.getRevenueReport(this.clubId, this.startDate(), this.endDate()).pipe(
        catchError((err) => {
          console.warn('Error fetching revenue report:', err);
          return of(null);
        })
      ),
      occupancy: this.adminService.getOccupancyReport(this.clubId, this.startDate(), this.endDate()).pipe(
        catchError((err) => {
          console.warn('Error fetching occupancy report:', err);
          return of(null);
        })
      )
    }).subscribe({
      next: ({ revenue, occupancy }) => {
        this.revenueReport.set(revenue);
        this.occupancyReport.set(occupancy);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false)
    });
  }

  loadStoreSales(): void {
    if (!this.clubId) return;
    this.adminService.getStoreSales(this.clubId).subscribe({
      next: (sales) => this.storeSales.set(sales),
      error: (e) => console.error('Error fetching store sales:', e)
    });
  }

  // Filtered store sales for the active period
  storeSalesInPeriod(): DailyStoreSale[] {
    const s = this.startDate();
    const e = this.endDate();
    return this.storeSales().filter((sale) => sale.sale_date >= s && sale.sale_date <= e);
  }

  storeRevenueCents(): number {
    return this.storeSalesInPeriod().reduce((sum, item) => sum + item.amount_cents, 0);
  }

  // Effective metrics computation
  effectiveRevenueCents(): number {
    const rep = this.revenueReport();
    if (rep) {
      return rep.total_revenue_cents;
    }
    if (this.selectedPreset() === 'today') {
      return this.totalRevenueCents;
    }
    return 0;
  }

  effectivePaidRevenueCents(): number {
    const rep = this.revenueReport();
    if (rep) {
      return rep.paid_revenue_cents ?? rep.total_revenue_cents;
    }
    if (this.selectedPreset() === 'today') {
      return this.totalRevenueCents;
    }
    return 0;
  }

  effectivePendingRevenueCents(): number {
    const rep = this.revenueReport();
    if (rep) {
      return rep.pending_revenue_cents ?? 0;
    }
    return 0;
  }

  effectiveBookingsCount(): number {
    const rep = this.revenueReport();
    if (rep) {
      return rep.total_bookings;
    }
    if (this.selectedPreset() === 'today') {
      return this.totalBookings;
    }
    return 0;
  }

  effectivePaidBookingsCount(): number {
    const rep = this.revenueReport();
    if (rep) {
      return rep.paid_bookings_count ?? rep.total_bookings;
    }
    if (this.selectedPreset() === 'today') {
      return this.totalBookings;
    }
    return 0;
  }

  effectivePendingBookingsCount(): number {
    const rep = this.revenueReport();
    if (rep) {
      return rep.pending_bookings_count ?? 0;
    }
    return 0;
  }

  consolidatedPaidTotalCents(): number {
    return this.effectivePaidRevenueCents() + this.storeRevenueCents();
  }

  consolidatedTotalCents(): number {
    return this.effectiveRevenueCents() + this.storeRevenueCents();
  }

  effectiveOccupancyPct(): number {
    const rep = this.occupancyReport();
    if (rep) {
      return Math.round(rep.overall_occupancy_percentage);
    }
    if (this.selectedPreset() === 'today') {
      return this.occupancyPct;
    }
    return 0;
  }

  courtPerformanceList() {
    const revCourts = this.revenueReport()?.by_court || [];
    const occCourts = this.occupancyReport()?.by_court || [];

    return this.courts.map((court) => {
      const rev = revCourts.find((r) => r.court_id === court.id);
      const occ = occCourts.find((o) => o.court_id === court.id);
      return {
        id: court.id,
        name: court.name,
        sport: court.sport,
        surface: court.surface,
        is_active: court.is_active,
        booking_count: rev ? rev.booking_count : 0,
        paid_booking_count: rev ? (rev.paid_booking_count ?? rev.booking_count) : 0,
        pending_booking_count: rev ? (rev.pending_booking_count ?? 0) : 0,
        revenue_cents: rev ? rev.total_revenue_cents : 0,
        paid_revenue_cents: rev ? (rev.paid_revenue_cents ?? rev.total_revenue_cents) : 0,
        pending_revenue_cents: rev ? (rev.pending_revenue_cents ?? 0) : 0,
        occupancy_percentage: occ ? Math.round(occ.occupancy_percentage) : 0
      };
    });
  }

  rangeText(): string {
    const s = this.startDate();
    const e = this.endDate();
    return s === e ? longDate(s) : `${shortDate(s)} – ${shortDate(e)}`;
  }

  dayText(ymd: string): string {
    return shortDate(ymd).split(' ').slice(1).join(' ');
  }

  saleDay(ymd: string): string {
    return shortDate(ymd);
  }

  courtName(name: string): string {
    return courtParts(name).title;
  }

  sportName(sport: string): string {
    return sportLabel(sport);
  }

  /** Barras de ingresos pagados por día: todos los días del periodo, con 0 donde no hubo ingresos. */
  dailyBars(): { date: string; cents: number; pct: number }[] {
    const byDate = new Map<string, number>();
    for (const d of this.revenueReport()?.daily ?? []) {
      byDate.set(d.date, d.paid_revenue_cents ?? d.total_revenue_cents);
    }
    const [sy, sm, sd] = this.startDate().split('-').map(Number);
    const [ey, em, ed] = this.endDate().split('-').map(Number);
    const end = new Date(ey, em - 1, ed).getTime();
    const values: { date: string; cents: number }[] = [];
    for (let t = new Date(sy, sm - 1, sd); t.getTime() <= end && values.length < 366; t = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1)) {
      const key = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
      values.push({ date: key, cents: byDate.get(key) ?? 0 });
    }
    if (values.length < 2) return [];
    const max = Math.max(1, ...values.map((v) => v.cents));
    return values.map((v) => ({ ...v, pct: v.cents === 0 ? 2 : Math.max(4, Math.round((v.cents / max) * 100)) }));
  }

  periodLabel(): string {
    const p = this.selectedPreset();
    if (p === 'today') return 'Hoy';
    if (p === 'yesterday') return 'Ayer';
    if (p === 'week') return 'Esta semana';
    if (p === 'month') return 'Este mes';
    return 'Personalizado';
  }

  submitStoreSale(): void {
    if (!this.clubId || this.saleAmountCop === null || this.saleAmountCop < 0) return;
    this.isSavingSale.set(true);

    const payload = {
      sale_date: this.saleDateInput,
      amount_cents: Math.round(Number(this.saleAmountCop) * 100),
      notes: this.saleNotes.trim() || undefined
    };

    this.adminService.saveStoreSale(this.clubId, payload).subscribe({
      next: () => {
        this.isSavingSale.set(false);
        this.saveSuccess.set(true);
        setTimeout(() => this.saveSuccess.set(false), 3000);
        this.saleAmountCop = null;
        this.saleNotes = '';
        this.loadStoreSales();
      },
      error: (err) => {
        this.isSavingSale.set(false);
        console.error('Error saving store sale:', err);
      }
    });
  }

  deleteStoreSale(saleId: string): void {
    if (!this.clubId) return;
    this.adminService.deleteStoreSale(this.clubId, saleId).subscribe({
      next: () => this.loadStoreSales(),
      error: (err) => console.error('Error deleting store sale:', err)
    });
  }

  formatCents(cents: number): string {
    return (cents / 100).toLocaleString('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0
    });
  }

  // --- Date Calculation Helpers (Colombia Timezone) ---
  private getBogotaToday(): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Bogota',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
  }

  private getYesterdayStr(todayStr: string): string {
    const [y, m, d] = todayStr.split('-').map(Number);
    const date = new Date(y, m - 1, d - 1);
    return this.formatDateObj(date);
  }

  private getThisWeekRange(todayStr: string): { start: string; end: string } {
    const [y, m, d] = todayStr.split('-').map(Number);
    const cur = new Date(y, m - 1, d);
    const day = cur.getDay(); // 0 is Sunday, 1 is Monday ... 6 is Saturday
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(y, m - 1, d + diffToMonday);
    const sunday = new Date(y, m - 1, d + diffToMonday + 6);
    return {
      start: this.formatDateObj(monday),
      end: this.formatDateObj(sunday)
    };
  }

  private getThisMonthRange(todayStr: string): { start: string; end: string } {
    const [y, m] = todayStr.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const last = new Date(y, m, 0);
    return {
      start: this.formatDateObj(first),
      end: this.formatDateObj(last)
    };
  }

  private formatDateObj(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
}
