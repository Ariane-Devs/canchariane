import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { PublicBookingService } from '../../services/public-booking.service';
import { PublicBookingResponse } from '../../models/public.models';
import { bookingShareUrl, addBookingToCalendar, canAddToCalendar } from '../../../../shared/booking-share';
import { clockText, courtLabel, durationLabel, formatMoney, isoToLocal, shortDate } from '../../../../shared/format';
import { KIconComponent } from '../../../../shared/ui/k-icon.component';
import { KLogoComponent } from '../../../../shared/ui/k-logo.component';
import { KModalComponent } from '../../../../shared/ui/k-modal.component';
import { KStatus, KStatusTagComponent } from '../../../../shared/ui/k-status-tag.component';

const CLUB_TIMEZONE = 'America/Bogota';

@Component({
  selector: 'app-booking-lookup',
  standalone: true,
  imports: [FormsModule, RouterLink, KIconComponent, KLogoComponent, KModalComponent, KStatusTagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="flex min-h-screen flex-col bg-surface text-ink">
      <header class="border-b border-line bg-surface-raised">
        <div class="mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between px-4 md:px-8">
          <a routerLink="/" class="k-btn k-btn--ghost k-btn--icon -ml-2 md:hidden" aria-label="Volver a los clubes">
            <k-icon name="arrow-left" />
          </a>
          <a routerLink="/" aria-label="Kancha, inicio" class="rounded-md"><k-logo /></a>
          <span class="size-11 md:hidden" aria-hidden="true"></span>
          <nav aria-label="Principal" class="hidden items-center gap-2 md:flex">
            <a routerLink="/lookup" class="k-btn k-btn--ghost" aria-current="page">Consultar reserva</a>
          </nav>
        </div>
      </header>

      <main class="mx-auto grid w-full max-w-[1040px] flex-1 grid-cols-[minmax(0,1fr)] content-start gap-4 px-4 py-4 md:grid-cols-2 md:items-start md:gap-12 md:px-8 md:py-10">
        <section aria-labelledby="consulta-titulo" class="flex flex-col gap-3">
          <h1 id="consulta-titulo" class="m-0 font-display text-display-lg uppercase md:text-display-xl">Consulta tu reserva</h1>
          <p class="m-0 text-body-lg text-ink-muted">Escribe el código que recibiste al reservar. Desde aquí puedes compartirla o cancelarla.</p>

          <form class="flex flex-col gap-2" (ngSubmit)="searchBooking()">
            <label class="k-label" for="codigo">Código de reserva</label>
            <div class="flex gap-2">
              <input
                id="codigo"
                name="codigo"
                class="k-input min-w-0 flex-1 uppercase"
                type="text"
                maxlength="14"
                autocomplete="off"
                autocapitalize="characters"
                spellcheck="false"
                placeholder="CAN-7K4M2P"
                [attr.aria-invalid]="errorMessage() ? 'true' : null"
                [attr.aria-describedby]="errorMessage() ? 'codigo-error' : null"
                [ngModel]="searchCode()"
                (ngModelChange)="searchCode.set($event)"
              />
              <button type="submit" class="k-btn k-btn--brand shrink-0" [disabled]="isSearching() || !searchCode().trim()">
                @if (isSearching()) {
                  <k-icon name="refresh" class="animate-spin" /> Buscando…
                } @else {
                  <k-icon name="search" /> Buscar
                }
              </button>
            </div>
            @if (errorMessage(); as msg) {
              <p id="codigo-error" class="k-error m-0" role="alert">
                <k-icon name="circle-alert" [size]="16" /> {{ msg }}
              </p>
              <p class="k-help m-0">¿Perdiste el código? Escríbele al club para que te lo recuerde.</p>
            }
          </form>
        </section>

        @if (booking(); as b) {
          <section class="k-club" aria-label="Detalle de tu reserva">
            <div class="flex flex-wrap gap-2">
              <k-status-tag [status]="statusOf(b.status)" [label]="statusLabel(b.status)" />
              <k-status-tag [status]="paymentOf(b.payment_status)" />
            </div>
            <h2 class="k-num m-0 font-display text-display-md uppercase">{{ whenText() }}</h2>
            <p class="m-0 text-body-lg text-ink-muted">{{ b.club_name }} · {{ courtText() }}</p>

            <dl class="m-0 border-t border-line-subtle">
              @for (row of detailRows(); track row.label) {
                <div class="flex items-start justify-between gap-3 lg:gap-4 border-b border-line-subtle py-3">
                  <dt class="text-body text-ink-muted">{{ row.label }}</dt>
                  <dd class="m-0 text-right text-body-strong">{{ row.value }}</dd>
                </div>
              }
            </dl>

            @if (actionError(); as msg) {
              <p class="k-alert k-alert--danger m-0" role="alert"><k-icon name="circle-alert" /> <span>{{ msg }}</span></p>
            }

            <div class="flex flex-wrap gap-2">
              <a [href]="shareUrl()" target="_blank" rel="noopener noreferrer" class="k-btn k-btn--secondary whitespace-nowrap">
                <k-icon name="message" /> Compartir por WhatsApp
              </a>
              @if (b.status === 'confirmed') {
                @if (calendarAvailable) {
                <button type="button" class="k-btn k-btn--secondary whitespace-nowrap" (click)="saveToCalendar()">
                  <k-icon name="calendar-plus" /> Guardar en el calendario
                </button>
                }
                <button type="button" class="k-btn k-btn--danger whitespace-nowrap" (click)="showCancelModal.set(true)">Cancelar reserva</button>
              }
            </div>
          </section>
        }
      </main>

      <footer class="border-t border-line bg-surface-raised py-4 lg:py-6 text-center text-label text-ink-muted">
        <span class="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1"><span class="inline-flex items-center gap-2"><k-logo [size]="20" [wordmark]="false" /> © 2026 Kancha · Pereira, Colombia</span>
        <span aria-hidden="true" class="max-sm:hidden">·</span>
        <a href="https://arianedevs.com" target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 text-label text-ink-muted hover:text-ink">Powered by <img src="/arianedevs-logo.svg" alt="ArianeDEVS" class="h-3.5 w-auto" /></a></span>
      </footer>
    </div>

    @if (showCancelModal()) {
      <k-modal title="¿Cancelar tu reserva?" icon="circle-x" tone="danger" (closed)="showCancelModal.set(false)">
        La cancha queda libre de inmediato para otra persona. Esta acción no se puede deshacer.
        <button actions type="button" class="k-btn k-btn--secondary" (click)="showCancelModal.set(false)">No, mantenerla</button>
        <button actions type="button" class="k-btn k-btn--danger" [disabled]="isCancelling()" (click)="cancelBooking()">
          {{ isCancelling() ? 'Cancelando…' : 'Sí, cancelar' }}
        </button>
      </k-modal>
    }
  `
})
export class BookingLookupComponent implements OnInit {
  private readonly publicService = inject(PublicBookingService);
  private readonly route = inject(ActivatedRoute);

  readonly searchCode = signal('');
  readonly isSearching = signal(false);
  readonly isCancelling = signal(false);
  readonly showCancelModal = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly booking = signal<PublicBookingResponse | null>(null);

  readonly whenText = computed(() => {
    const b = this.booking();
    if (!b) return '';
    const start = isoToLocal(b.start_time, CLUB_TIMEZONE);
    return `${shortDate(start.date)} · ${clockText(start.time)}`;
  });

  readonly courtText = computed(() => courtLabel(this.booking()?.court_name ?? ''));

  readonly detailRows = computed(() => {
    const b = this.booking();
    if (!b) return [];
    const minutes = Math.round((new Date(b.end_time).getTime() - new Date(b.start_time).getTime()) / 60000);
    const rows = [{ label: 'Duración', value: durationLabel(minutes) }];
    if (b.customer_name) rows.push({ label: 'Reservada a nombre de', value: b.customer_name });
    rows.push({ label: 'Total', value: `${formatMoney(b.price_cents)} · se paga en el club` });
    return rows;
  });

  ngOnInit(): void {
    const codeParam = this.route.snapshot.queryParamMap.get('code');
    if (codeParam) {
      this.searchCode.set(codeParam.trim().toUpperCase());
      this.searchBooking();
    }
  }

  searchBooking(): void {
    const code = this.searchCode().trim().toUpperCase();
    if (!code) return;

    this.isSearching.set(true);
    this.errorMessage.set(null);
    this.actionError.set(null);
    this.booking.set(null);

    this.publicService.lookupBooking(code).subscribe({
      next: (res) => {
        this.booking.set(res);
        this.isSearching.set(false);
      },
      error: (err) => {
        this.isSearching.set(false);
        this.errorMessage.set(
          err.status === 404 || !err.status
            ? 'No encontramos ese código. Revisa que empiece por CAN- y tenga 6 letras o números.'
            : this.errorText(err, 'No pudimos consultar la reserva. Intenta de nuevo.')
        );
      }
    });
  }

  cancelBooking(): void {
    const code = this.booking()?.code;
    if (!code) return;

    this.isCancelling.set(true);
    this.actionError.set(null);
    this.publicService.cancelBooking(code, 'Cancelada por el usuario desde la web').subscribe({
      next: (cancelled) => {
        this.booking.update((b) => (b ? { ...b, status: cancelled.status } : b));
        this.isCancelling.set(false);
        this.showCancelModal.set(false);
      },
      error: (err) => {
        this.isCancelling.set(false);
        this.showCancelModal.set(false);
        this.actionError.set(this.errorText(err, 'No pudimos cancelar la reserva. Intenta de nuevo.'));
      }
    });
  }

  shareUrl(): string {
    const b = this.booking();
    return b ? bookingShareUrl(b, b.club_name, CLUB_TIMEZONE) : '#';
  }

  readonly calendarAvailable = canAddToCalendar();

  saveToCalendar(): void {
    const b = this.booking();
    if (b) addBookingToCalendar(b, b.club_name);
  }

  statusOf(status: string): KStatus {
    switch (status) {
      case 'held':
        return 'apartada';
      case 'completed':
        return 'completada';
      case 'no_show':
        return 'noasistio';
      case 'cancelled':
      case 'expired':
        return 'cancelada';
      default:
        return 'confirmada';
    }
  }

  statusLabel(status: string): string | null {
    return status === 'expired' ? 'Expirada' : null;
  }

  paymentOf(payment: string): KStatus {
    return payment === 'paid' ? 'pagado' : 'pendiente';
  }

  private errorText(err: { error?: { detail?: unknown } }, fallback: string): string {
    const detail = err?.error?.detail;
    return typeof detail === 'string' ? detail : fallback;
  }
}
