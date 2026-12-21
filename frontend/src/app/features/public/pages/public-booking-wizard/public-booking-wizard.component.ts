import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Meta, Title } from '@angular/platform-browser';

import { PublicBookingService } from '../../services/public-booking.service';
import { CourtMapComponent } from '../../components/court-map/court-map.component';
import { CountdownTimerComponent } from '../../components/countdown-timer/countdown-timer.component';
import {
  ClubAnnouncement,
  CourtGroupPublicDTO,
  CreateHoldResponse,
  PublicBookingResponse,
  PublicClub,
  PublicClubLayout,
  PublicSlot
} from '../../models/public.models';
import { COUNTRY_DIAL_CODES, DEFAULT_DIAL_CODE } from '../../../../core/constants/country-codes';
import {
  clock,
  clockText,
  courtLabel,
  durationLabel,
  formatMoney,
  fromMinutes,
  initials,
  isoToLocal,
  longDate,
  parseYmd,
  shortDate,
  timeRange,
  toMinutes
} from '../../../../shared/format';
import { bookingShareUrl, addBookingToCalendar, canAddToCalendar } from '../../../../shared/booking-share';
import { sportCategory, sportCategoryIcon, sportLabel } from '../../../../shared/sports';
import { IconName } from '../../../../shared/ui/icons';
import { KIconComponent } from '../../../../shared/ui/k-icon.component';
import { KLogoComponent } from '../../../../shared/ui/k-logo.component';
import { KModalComponent } from '../../../../shared/ui/k-modal.component';

type SelStep = 'day' | 'sport' | 'hour' | 'court';
type FlowStep = SelStep | 'data';
type DayPart = 'morning' | 'afternoon' | 'night';

interface DayOption {
  dateStr: string;
  label: string;
  dayNumber: number;
  spoken: string;
  isOpen: boolean;
}

interface HourRow {
  hour: string;
  time: string;
  meridiem: string;
  count: number;
  price: number | null;
  available: boolean;
  taken: boolean;
}

interface ActionView {
  label: string;
  price: number | null;
  note: string;
  button: string;
  busyLabel: string;
  submit: boolean;
  disabled: boolean;
  busy: boolean;
}

const DAY_PARTS: { key: DayPart; label: string }[] = [
  { key: 'morning', label: 'Mañana' },
  { key: 'afternoon', label: 'Tarde' },
  { key: 'night', label: 'Noche' }
];

const STEP_TITLE: Record<FlowStep, string> = {
  day: '¿Qué día juegas?',
  sport: '¿Qué vas a jugar?',
  hour: 'Elige la hora',
  court: 'Elige tu cancha',
  data: 'Tus datos'
};

const PLURAL_WEEKDAY = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados'];

@Component({
  selector: 'app-public-booking-wizard',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    FormsModule,
    RouterLink,
    CourtMapComponent,
    CountdownTimerComponent,
    KIconComponent,
    KLogoComponent,
    KModalComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="flex min-h-screen flex-col bg-surface text-ink">
      <!-- Banda del club: es la única barra de arriba -->
      <header class="bg-brand-600 text-on-brand">
        <div class="mx-auto flex w-full max-w-[1280px] items-center gap-3 px-4 py-3 lg:gap-4 lg:px-8 lg:py-6">
          @if (cameFromHome()) {
            @if (currentStep() !== 3) {
              <button type="button" class="k-btn k-btn--ghost k-btn--icon -ml-2 text-on-brand lg:hidden" aria-label="Volver" (click)="back()">
                <k-icon name="arrow-left" />
              </button>
            }
            <a routerLink="/" class="k-btn k-btn--ghost k-btn--icon -ml-2 hidden text-on-brand lg:inline-flex" aria-label="Ver todos los clubes">
              <k-icon name="arrow-left" />
            </a>
          }
          @if (club(); as c) {
            @if (c.logo_url) {
              <img [src]="c.logo_url" [alt]="'Logo de ' + c.name" class="size-10 shrink-0 rounded-full bg-surface-raised object-cover lg:size-14" />
            } @else {
              <span class="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-raised text-label font-bold text-ink lg:size-14 lg:text-title" aria-hidden="true">{{ initials(c.name) }}</span>
            }
            <div class="min-w-0 flex-1">
              <h1 class="m-0 text-title font-bold leading-tight lg:font-display lg:text-display-lg lg:uppercase">{{ c.name }}</h1>
              <p class="m-0 text-label text-on-brand-muted">{{ clubSubtitle() }}</p>
            </div>
            @if (clubWhatsAppUrl(); as wa) {
              <a [href]="wa" target="_blank" rel="noopener noreferrer" class="k-btn hidden border-on-brand text-on-brand lg:inline-flex">
                <k-icon name="message" /> Escribir al club
              </a>
            }
          } @else {
            <div class="h-10 flex-1 animate-pulse rounded-md bg-on-brand/20"></div>
          }
          <nav aria-label="Principal" class="flex shrink-0 items-center gap-2">
            <a routerLink="/lookup" class="k-btn k-btn--ghost k-btn--icon text-on-brand lg:hidden" aria-label="Consultar reserva">
              <k-icon name="search" />
            </a>
            <a routerLink="/lookup" class="k-btn k-btn--ghost hidden text-on-brand lg:inline-flex">Consultar reserva</a>
          </nav>
        </div>
      </header>

      <main class="mx-auto w-full max-w-[1280px] flex-1 px-4 pb-44 pt-4 lg:px-8 lg:pb-12 lg:pt-6">
        @if (loadError()) {
          <div class="k-club mx-auto max-w-md items-center gap-3 py-4 lg:py-10 text-center">
            <span class="flex size-14 items-center justify-center rounded-full bg-cancelada-bg text-cancelada-fg"><k-icon name="wifi-off" [size]="28" /></span>
            <h2 class="m-0 text-title font-bold">No pudimos abrir este club</h2>
            <p class="m-0 text-body text-ink-muted">Revisa tu conexión o que el enlace esté bien escrito.</p>
            <button type="button" class="k-btn k-btn--brand w-full" (click)="loadClubAndLayout()"><k-icon name="refresh" /> Reintentar</button>
            <a routerLink="/" class="k-btn k-btn--ghost">Ver todos los clubes</a>
          </div>
        } @else if (currentStep() === 3 && confirmedBooking()) {
          <!-- ===================== CONFIRMACIÓN ===================== -->
          @let booking = confirmedBooking()!;
          <div class="mx-auto grid max-w-[980px] gap-4 lg:grid-cols-2 lg:items-start lg:gap-12 lg:pt-4">
            <div class="flex flex-col gap-3 lg:gap-4">
              <span
                class="flex size-14 items-center justify-center rounded-full lg:size-16"
                [class]="isCancelled() ? 'bg-cancelada-bg text-cancelada-fg' : 'bg-pagado-bg text-pagado-fg'"
              >
                <k-icon [name]="isCancelled() ? 'circle-x' : 'check'" [size]="32" [strokeWidth]="2.4" />
              </span>
              <div class="flex flex-col gap-2">
                <h2 class="m-0 font-display text-display-lg uppercase lg:text-display-xl">
                  {{ isCancelled() ? 'Reserva cancelada' : '¡Listo, a jugar!' }}
                </h2>
                <p class="m-0 text-body-lg text-ink-muted">
                  {{ isCancelled() ? 'La cancha quedó libre para otra persona.' : 'Tu cancha quedó reservada. Muestra este código al llegar.' }}
                </p>
              </div>

              <div class="flex items-center justify-between gap-3 rounded-xl bg-ink p-3 lg:p-4 text-surface-raised">
                <div class="min-w-0">
                  <p class="m-0 text-label">Código de reserva</p>
                  <p class="k-num m-0 select-all font-display text-display-lg leading-none text-accent-300 lg:text-display-xl">{{ booking.code }}</p>
                </div>
                <button type="button" class="k-btn border-surface-raised/30 text-surface-raised" (click)="copyCode()">
                  <k-icon name="copy" /> <span aria-live="polite">{{ copied() ? 'Copiado' : 'Copiar' }}</span>
                </button>
              </div>

              @if (!isCancelled()) {
                <div class="flex flex-wrap gap-2">
                  <a [href]="whatsAppShareUrl()" target="_blank" rel="noopener noreferrer" class="k-btn k-btn--primary k-btn--lg whitespace-nowrap">
                    <k-icon name="message" /> Compartir por WhatsApp
                  </a>
                  @if (calendarAvailable) {
                  <button type="button" class="k-btn k-btn--secondary k-btn--lg whitespace-nowrap" (click)="downloadIcs()">
                    <k-icon name="calendar-plus" /> Guardar en el calendario
                  </button>
                  }
                </div>
              }
            </div>

            <div class="flex flex-col gap-3">
              <dl class="m-0 rounded-lg border border-line bg-surface-raised px-4">
                @for (row of confirmationRows(); track row.label) {
                  <div class="flex items-start justify-between gap-3 lg:gap-4 border-t border-line-subtle py-3 first:border-t-0">
                    <dt class="text-body text-ink-muted">{{ row.label }}</dt>
                    <dd class="m-0 text-right text-body-strong">{{ row.value }}</dd>
                  </div>
                }
              </dl>

              @if (!isCancelled()) {
                <p class="k-alert k-alert--info m-0">
                  <k-icon name="info" />
                  <span>¿No puedes ir? Cancela con tu código para que otra persona pueda usar la cancha.</span>
                </p>
                @if (errorMessage(); as msg) {
                  <p class="k-alert k-alert--danger m-0" role="alert"><k-icon name="circle-alert" /> <span>{{ msg }}</span></p>
                }
                <button type="button" class="k-btn k-btn--danger w-fit" (click)="showCancelModal.set(true)">Cancelar reserva</button>
              }
              <button type="button" class="k-btn k-btn--ghost w-fit" (click)="resetWizard()">
                <k-icon name="arrow-left" [size]="18" /> Hacer otra reserva
              </button>
            </div>
          </div>
        } @else {
          <div class="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6">
            <div class="flex max-w-[896px] flex-col gap-3">
              @if (!club()) {
                <div class="k-club" aria-hidden="true">
                  <div class="h-8 w-2/3 animate-pulse rounded-md bg-surface-sunken"></div>
                  <div class="h-16 animate-pulse rounded-md bg-surface-sunken"></div>
                </div>
              } @else {
                <!-- Anuncio del club -->
                @if (selStep() === 'day' && currentStep() === 1 && club()!.announcement?.is_active) {
                  @let ann = club()!.announcement!;
                  <aside class="k-club flex-row items-start" aria-label="Anuncio del club">
                    @if (ann.image_url) {
                      <img [src]="ann.image_url" alt="" class="size-24 shrink-0 rounded-md object-cover" />
                    }
                    <div class="flex min-w-0 flex-1 flex-col gap-2">
                      <p class="m-0 flex items-center gap-1.5 text-label font-semibold text-brand-600">
                        <k-icon name="megaphone" [size]="16" /> {{ ann.tag || 'Anuncio del club' }}
                      </p>
                      <h2 class="m-0 text-title font-bold leading-snug">{{ ann.title }}</h2>
                      @if (ann.description) {
                        <p class="m-0 line-clamp-3 whitespace-pre-line text-body text-ink-muted">{{ ann.description }}</p>
                      }
                      @if (ann.action_type === 'whatsapp' && ann.action_phone) {
                        <a [href]="announcementWhatsAppUrl(ann)" target="_blank" rel="noopener noreferrer" class="k-btn k-btn--secondary w-fit">
                          <k-icon name="message" /> {{ ann.action_label || 'Escribir al club' }}
                        </a>
                      } @else if (ann.action_type === 'link' && ann.action_url) {
                        <a [href]="ann.action_url" target="_blank" rel="noopener noreferrer" class="k-btn k-btn--secondary w-fit">
                          {{ ann.action_label || 'Más información' }}
                        </a>
                      }
                    </div>
                  </aside>
                }

                <!-- Apartado vigente -->
                @if (currentStep() === 2 && hold(); as h) {
                  <div class="flex items-center justify-between gap-3 rounded-lg bg-apartada-bg px-4 py-3 text-apartada-fg">
                    <p class="m-0 text-body">
                      Te apartamos la <b>{{ holdCourtTitle() }}</b> mientras completas tus datos.
                    </p>
                    <app-countdown-timer [expiresAt]="h.expires_at" (expired)="onHoldExpired()" />
                  </div>
                }

                @for (key of steps(); track key; let i = $index) {
                  @let status = statusOf(key);
                  @if (status === 'done') {
                    @let sum = summary(key);
                    <div class="flex items-center gap-3 rounded-lg border border-line bg-surface-raised py-2 pl-3 pr-1">
                      <span class="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-on-brand"><k-icon name="check" [size]="14" [strokeWidth]="3" /></span>
                      <div class="min-w-0 flex-1">
                        <p class="m-0 text-caption text-ink-muted">{{ sum.label }}</p>
                        <p class="m-0 truncate text-body-strong">{{ sum.value }}</p>
                      </div>
                      <button type="button" class="k-btn k-btn--ghost" [attr.aria-label]="'Cambiar: ' + sum.label" (click)="goToStep(key)">Cambiar</button>
                    </div>
                  } @else if (status === 'active') {
                    <section class="rounded-xl border-2 border-brand-600 bg-surface-raised p-3 lg:p-5" [attr.aria-labelledby]="'paso-' + key">
                      <div class="mb-3 flex items-start justify-between gap-3">
                        <h2 [id]="'paso-' + key" class="m-0 font-display text-display-lg uppercase">{{ stepTitle(key) }}</h2>
                        <span class="shrink-0 pt-1 text-caption text-ink-muted">Paso {{ i + 1 }} de {{ steps().length }}</span>
                      </div>

                      @if (errorMessage(); as msg) {
                        <p class="k-alert k-alert--danger mb-3 mt-0" role="alert"><k-icon name="circle-alert" /> <span>{{ msg }}</span></p>
                      }

                      @switch (key) {
                        @case ('day') {
                          <div class="k-dates" role="group" aria-label="Día">
                            @for (day of availableDays(); track day.dateStr) {
                              <button
                                type="button"
                                class="k-date"
                                [attr.aria-pressed]="selectedDate() === day.dateStr"
                                [attr.aria-disabled]="!day.isOpen"
                                [attr.aria-label]="day.spoken"
                                (click)="pickDay(day)"
                              >
                                <span>{{ day.label }}</span>
                                <b>{{ day.dayNumber }}</b>
                              </button>
                            }
                          </div>
                          @if (closedDaysNote(); as note) {
                            <p class="mb-0 mt-3 text-body text-ink-muted">{{ note }}</p>
                          }
                        }

                        @case ('sport') {
                          @if (choosesSport()) {
                          <div role="radiogroup" aria-label="Deporte" class="flex flex-col gap-2">
                            @for (g of courtGroups(); track g.id) {
                              @let isOn = activeGroup()?.id === g.id;
                              <button
                                type="button"
                                role="radio"
                                class="flex min-h-14 items-center gap-3 rounded-lg border-2 p-3 text-left"
                                [class]="isOn ? 'border-brand-600 bg-brand-50' : 'border-line bg-surface-raised'"
                                [attr.aria-checked]="isOn"
                                (click)="selectGroup(g.id)"
                              >
                                <k-icon [name]="groupIcon(g)" [size]="24" />
                                <span class="flex min-w-0 flex-1 flex-col">
                                  <span class="text-body-lg font-semibold leading-tight">{{ groupName(g) }}</span>
                                  <span class="text-label text-ink-muted">{{ groupDetail(g) }}</span>
                                </span>
                                <span class="k-num shrink-0 font-display text-display-sm">{{ money(g.price_per_hour_cents) }}<small class="font-sans text-label font-normal">/h</small></span>
                                @if (isOn) {
                                  <span class="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-on-brand"><k-icon name="check" [size]="16" [strokeWidth]="3" /></span>
                                } @else {
                                  <span class="size-6 shrink-0 rounded-full border-2 border-line-strong"></span>
                                }
                              </button>
                            }
                          </div>
                          }

                          @if (choosesDuration()) {
                            @if (choosesSport()) {
                              <p class="mb-2 mt-3 lg:mt-4 text-body-strong">¿Cuánto tiempo?</p>
                            }
                            <div class="k-seg" role="tablist" aria-label="Duración">
                              @for (min of durationOptions(); track min) {
                                <button type="button" role="tab" [attr.aria-selected]="selectedDuration() === min" (click)="selectDuration(min)">
                                  {{ durationText(min) }}
                                </button>
                              }
                            </div>
                          }
                        }

                        @case ('hour') {
                          @if (takenHour(); as taken) {
                            <p class="k-alert k-alert--warning mb-3 mt-0" role="alert">
                              <k-icon name="circle-alert" />
                              <span>Alguien acaba de reservar las <b>{{ clockText(taken) }}</b> Elige otra hora; las demás siguen libres.</span>
                            </p>
                          }

                          @if (isLoadingSlots()) {
                            <div role="status" class="flex flex-col gap-3">
                              <p class="m-0 flex items-center gap-2 text-body text-ink-muted"><k-icon name="refresh" [size]="18" /> Buscando horas libres…</p>
                              @for (n of [1, 2, 3, 4]; track n) {
                                <div class="flex items-center gap-3 border-t border-line-subtle pt-3">
                                  <div class="h-8 w-14 animate-pulse rounded-md bg-surface-sunken"></div>
                                  <div class="h-4 flex-1 animate-pulse rounded-md bg-surface-sunken"></div>
                                  <div class="h-6 w-16 animate-pulse rounded-md bg-surface-sunken"></div>
                                </div>
                              }
                            </div>
                          } @else if (slotsError()) {
                            <div class="flex flex-col items-center gap-3 py-4 lg:py-6 text-center">
                              <span class="flex size-14 items-center justify-center rounded-full bg-cancelada-bg text-cancelada-fg"><k-icon name="wifi-off" [size]="28" /></span>
                              <h3 class="m-0 text-title font-bold">No pudimos cargar los horarios</h3>
                              <p class="m-0 max-w-[260px] text-body text-ink-muted">Revisa tu conexión. Lo que ya elegiste sigue guardado.</p>
                              <button type="button" class="k-btn k-btn--brand w-full max-w-xs" (click)="loadAvailability()"><k-icon name="refresh" /> Reintentar</button>
                            </div>
                          } @else if (isCurrentDayClosed()) {
                            <div class="flex flex-col items-center gap-3 py-4 lg:py-6 text-center">
                              <span class="flex size-14 items-center justify-center rounded-full bg-surface-sunken text-ink-muted"><k-icon name="calendar" [size]="28" /></span>
                              <h3 class="m-0 text-title font-bold">El club no abre este día</h3>
                              <p class="m-0 max-w-[260px] text-body text-ink-muted">Elige otro día para ver las horas libres.</p>
                              <button type="button" class="k-btn k-btn--primary w-full max-w-xs" (click)="goToStep('day')">Elegir otro día</button>
                            </div>
                          } @else {
                            <div class="k-seg" role="tablist" aria-label="Franja del día">
                              @for (part of dayParts; track part.key) {
                                <button type="button" role="tab" [attr.aria-selected]="selectedDayPart() === part.key" (click)="selectedDayPart.set(part.key)">{{ part.label }}</button>
                              }
                            </div>

                            @if (partRows().length === 0 || partAvailableCount() === 0) {
                              <div class="flex flex-col items-center gap-3 py-4 lg:py-6 text-center">
                                <span class="flex size-14 items-center justify-center rounded-full bg-surface-sunken text-ink-muted"><k-icon name="clock" [size]="28" /></span>
                                @if (otherPart(); as other) {
                                  <h3 class="m-0 text-title font-bold">{{ partLabel(selectedDayPart()) }} sin horas libres</h3>
                                  <p class="m-0 max-w-[260px] text-body text-ink-muted">
                                    En {{ partLabel(other.key).toLowerCase() }} {{ other.count === 1 ? 'queda 1 hora libre' : 'quedan ' + other.count + ' horas libres' }}.
                                  </p>
                                  <button type="button" class="k-btn k-btn--primary w-full max-w-xs" (click)="selectedDayPart.set(other.key)">Ver {{ partLabel(other.key).toLowerCase() }}</button>
                                } @else {
                                  <h3 class="m-0 text-title font-bold">No quedan horas libres este día</h3>
                                  <p class="m-0 max-w-[260px] text-body text-ink-muted">Prueba con otro día o con otra duración.</p>
                                }
                                <button type="button" class="k-btn k-btn--ghost" (click)="goToStep('day')">Probar otro día</button>
                              </div>
                            } @else {
                              <ul class="m-0 mt-3 list-none p-0 lg:grid lg:grid-cols-5 lg:gap-3">
                                @for (row of partRows(); track row.hour) {
                                  <li>
                                    <button
                                      type="button"
                                      class="k-slot lg:min-h-24 lg:flex-wrap lg:content-start lg:gap-x-1.5 lg:rounded-md lg:border lg:border-line lg:bg-surface-raised lg:p-3"
                                      [class.k-slot--full]="!row.available && !row.taken"
                                      [class.k-slot--taken]="row.taken"
                                      [attr.aria-pressed]="selectedHour() === row.hour"
                                      [attr.aria-disabled]="!row.available"
                                      (click)="row.available && pickHour(row.hour)"
                                    >
                                      <span class="k-slot__time lg:w-auto lg:text-left">{{ row.time }}</span>
                                      <span class="k-slot__mer lg:w-auto">{{ row.meridiem }}</span>
                                      @if (row.price !== null) {
                                        <span class="k-slot__price lg:order-3 lg:basis-full">{{ money(row.price) }}</span>
                                      }
                                      <span class="k-slot__note lg:order-4 lg:basis-full">{{ rowNote(row) }}</span>
                                    </button>
                                  </li>
                                }
                              </ul>
                            }
                          }
                        }

                        @case ('court') {
                          <div class="k-seg mb-3 max-w-56" role="tablist" aria-label="Vista de canchas">
                            <button type="button" role="tab" [attr.aria-selected]="activeView() === 'map'" (click)="activeView.set('map')">Plano</button>
                            <button type="button" role="tab" [attr.aria-selected]="activeView() === 'list'" (click)="activeView.set('list')">Lista</button>
                          </div>

                          @if (activeView() === 'map') {
                            <app-court-map [layout]="layout()" [slots]="mapSlots()" [selectedCourtId]="selectedCourtId()" (courtSelect)="pickCourt($event)" />
                          } @else {
                            <div class="flex flex-col gap-2">
                              @for (court of groupCourts(); track court.id) {
                                @let slot = getSlotForCourt(court.id);
                                @let isOn = selectedCourtId() === court.id;
                                <button
                                  type="button"
                                  class="flex min-h-14 items-center gap-3 rounded-lg border-2 p-3 text-left"
                                  [class]="isOn ? 'border-brand-600 bg-brand-50' : slot ? 'border-line bg-surface-raised' : 'border-line bg-surface-sunken text-ink-muted'"
                                  [attr.aria-pressed]="isOn"
                                  [attr.aria-disabled]="!slot"
                                  (click)="slot && pickCourt(court.id)"
                                >
                                  <span class="flex min-w-0 flex-1 flex-col">
                                    <span class="text-body-lg font-semibold leading-tight">{{ courtLabel(court.name) }}</span>
                                    <span class="text-label text-ink-muted">{{ slot ? (formatSurface(court.surface) + (court.is_covered ? ' · techada' : '')) : 'No disponible a esta hora' }}</span>
                                  </span>
                                  @if (slot) {
                                    <span class="k-num font-display text-display-sm">{{ money(slot.price_cents) }}</span>
                                  }
                                  @if (isOn) {
                                    <span class="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-on-brand"><k-icon name="check" [size]="16" [strokeWidth]="3" /></span>
                                  }
                                </button>
                              }
                            </div>
                          }
                        }

                        @case ('data') {
                          <form id="datos-form" class="flex flex-col gap-3 lg:gap-4" (ngSubmit)="confirmBooking()">
                            <div class="k-field">
                              <label class="k-label" for="nombre">Nombre</label>
                              <input id="nombre" name="nombre" class="k-input" type="text" autocomplete="name" required placeholder="Ej: Juliana Vélez"
                                [ngModel]="customerName()" (ngModelChange)="customerName.set($event)" />
                            </div>
                            <div class="k-field">
                              <label class="k-label" for="celular">Celular</label>
                              <div class="flex gap-2">
                                <select class="k-input w-28 shrink-0" name="dial" aria-label="Indicativo del país" [ngModel]="customerDialCode()" (ngModelChange)="customerDialCode.set($event)">
                                  @for (c of countryCodes; track c.code) {
                                    <option [value]="c.dial_code">{{ c.code }} {{ c.dial_code }}</option>
                                  }
                                </select>
                                <input id="celular" name="celular" class="k-input min-w-0 flex-1" type="tel" inputmode="tel" autocomplete="tel-national" required placeholder="300 123 4567"
                                  [ngModel]="customerPhone()" (ngModelChange)="customerPhone.set($event)" />
                              </div>
                              <span class="k-help">El club te contacta a este número si algo cambia.</span>
                            </div>
                            <div class="k-field">
                              <label class="k-label" for="correo">Correo</label>
                              <input id="correo" name="correo" class="k-input" type="email" autocomplete="email" required placeholder="tucorreo@ejemplo.com"
                                [ngModel]="customerEmail()" (ngModelChange)="customerEmail.set($event)" />
                              <span class="k-help">Lo usamos para identificar tu reserva.</span>
                            </div>
                          </form>
                        }
                      }
                    </section>
                  } @else {
                    <div class="flex items-center gap-3 rounded-lg border border-dashed border-line-strong p-3">
                      <span class="w-6 text-center font-display text-display-md text-ink-muted">{{ i + 1 }}</span>
                      <div>
                        <p class="m-0 text-body-strong">{{ todoTitle(key) }}</p>
                        <p class="m-0 text-label text-ink-muted">{{ todoHint(key) }}</p>
                      </div>
                    </div>
                  }
                }

                @if (currentStep() === 2 && hold()) {
                  <p class="m-0 flex items-center justify-between gap-3 px-1 text-label text-ink-muted">
                    <span>{{ holdSummaryLeft() }}</span>
                    <span class="text-right">{{ holdSummaryRight() }}</span>
                  </p>
                }
              }
            </div>

            <!-- Panel "Tu reserva" (escritorio) -->
            @if (club()) {
              <aside class="hidden lg:sticky lg:top-6 lg:block" aria-label="Resumen de tu reserva">
                <div class="flex flex-col gap-3 rounded-xl bg-ink p-4 lg:p-5 text-surface-raised">
                  <h2 class="m-0 font-display text-display-md uppercase">Tu reserva</h2>
                  <dl class="m-0">
                    @for (row of sidebarRows(); track row.label) {
                      <div class="flex items-start justify-between gap-3 lg:gap-4 border-t border-surface-raised/15 py-2.5">
                        <dt class="text-body text-surface-raised/70">{{ row.label }}</dt>
                        <dd class="m-0 text-right text-body-strong">{{ row.value }}</dd>
                      </div>
                    }
                  </dl>
                  <div class="flex items-end justify-between gap-3 border-t border-surface-raised/15 pt-3">
                    <span class="text-body text-surface-raised/70">Total</span>
                    <span class="k-num font-display text-display-xl leading-none text-accent-300">{{ action()?.price != null ? money(action()!.price) : '—' }}</span>
                  </div>
                  @if (action(); as a) {
                    <ng-container *ngTemplateOutlet="actionButton; context: { $implicit: a }" />
                  } @else {
                    <p class="m-0 text-label text-surface-raised/70">Elige el día para empezar.</p>
                  }
                  <p class="m-0 text-center text-label text-surface-raised/70">Pagas en el club. Sin crear cuenta.</p>
                </div>
              </aside>
            }
          </div>
        }
      </main>

      <footer class="flex flex-col items-center gap-1 border-t border-line bg-surface-raised py-3 lg:py-6 text-center text-label text-ink-muted">
        <a routerLink="/lookup" class="k-btn k-btn--ghost lg:hidden">Consultar reserva</a>
        <span class="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1"><span class="inline-flex items-center gap-2"><k-logo [size]="20" [wordmark]="false" /> Reservas con Kancha</span>
        <span aria-hidden="true" class="max-sm:hidden">·</span>
        <a href="https://arianedevs.com" target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 text-label text-ink-muted hover:text-ink">Powered by <img src="/arianedevs-logo.svg" alt="ArianeDEVS" class="h-3.5 w-auto" /></a></span>
      </footer>
    </div>

    <!-- Barra de acción (celular) -->
    @if (action(); as a) {
      <div class="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 bg-ink px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 text-surface-raised lg:hidden">
        <div class="min-w-0">
          <p class="m-0 truncate text-label">{{ a.label }}</p>
          <p class="k-num m-0 font-display text-display-lg leading-none text-accent-300">{{ a.price != null ? money(a.price) : '—' }}</p>
          <p class="m-0 text-caption text-surface-raised/80">{{ a.note }}</p>
        </div>
        <ng-container *ngTemplateOutlet="actionButton; context: { $implicit: a }" />
      </div>
    }

    <ng-template #actionButton let-a>
      @if (a.submit) {
      <button
        class="k-btn k-btn--primary k-btn--lg shrink-0 max-lg:w-auto lg:w-full"
        [type]="a.submit ? 'submit' : 'button'"
        [attr.form]="a.submit ? 'datos-form' : null"
        [disabled]="a.disabled || a.busy"
        (click)="onActionClick(a.submit)"
      >
        @if (a.busy) {
          <k-icon name="refresh" class="animate-spin" /> {{ a.busyLabel }}
        } @else {
          {{ a.button }} <k-icon name="arrow-right" />
        }
      </button>
      }
    </ng-template>

    @if (showExpiredModal()) {
      <k-modal title="Se acabaron tus 10 minutos" icon="clock" tone="apartada" (closed)="showExpiredModal.set(false)">
        Liberamos la cancha. Si sigue libre, puedes apartarla otra vez.
        <button actions type="button" class="k-btn k-btn--primary" (click)="showExpiredModal.set(false)">Volver a elegir hora</button>
      </k-modal>
    }

    @if (showCancelModal()) {
      <k-modal title="¿Cancelar tu reserva?" icon="circle-x" tone="danger" (closed)="showCancelModal.set(false)">
        La cancha queda libre de inmediato para otra persona. Esta acción no se puede deshacer.
        <button actions type="button" class="k-btn k-btn--secondary" (click)="showCancelModal.set(false)">No, mantenerla</button>
        <button actions type="button" class="k-btn k-btn--danger" [disabled]="isCancellingBooking()" (click)="handleCancelConfirmedBooking()">
          {{ isCancellingBooking() ? 'Cancelando…' : 'Sí, cancelar' }}
        </button>
      </k-modal>
    }
  `
})
export class PublicBookingWizardComponent implements OnInit {
  private readonly publicService = inject(PublicBookingService);
  private readonly titleService = inject(Title);
  private readonly metaService = inject(Meta);
  private readonly router = inject(Router);

  /** El botón de volver al inicio solo se ofrece a quien llegó desde el directorio, no a quien abrió el enlace directo. */
  readonly cameFromHome = signal<boolean>(typeof history !== 'undefined' && history.state?.fromHome === true);

  readonly slug = input<string>('club-alpha');

  // Formatos para la plantilla
  readonly money = formatMoney;
  readonly clockText = clockText;
  readonly courtLabel = courtLabel;
  readonly initials = initials;
  readonly durationText = durationLabel;
  readonly dayParts = DAY_PARTS;
  readonly countryCodes = COUNTRY_DIAL_CODES;

  // Estado del club
  readonly club = signal<PublicClub | null>(null);
  readonly layout = signal<PublicClubLayout | null>(null);
  readonly loadError = signal(false);
  readonly allDaySlots = signal<PublicSlot[]>([]);
  readonly isLoadingSlots = signal(false);
  readonly slotsError = signal(false);

  // Selección
  readonly currentStep = signal<1 | 2 | 3>(1);
  readonly selStep = signal<SelStep>('day');
  readonly selectedDate = signal('');
  readonly selectedHour = signal('');
  readonly selectedCourtId = signal<string | null>(null);
  readonly selectedGroupId = signal<string | null>(null);
  readonly selectedDuration = signal(60);
  /** Cada cuántos minutos puede empezar una reserva: lo que fije el club, o cada hora. */
  readonly stepMinutes = signal<number>(60);
  readonly selectedDayPart = signal<DayPart>('afternoon');
  readonly activeView = signal<'map' | 'list'>('map');
  readonly takenHour = signal<string | null>(null);

  // Apartado, datos y confirmación
  readonly hold = signal<CreateHoldResponse | null>(null);
  readonly isHolding = signal(false);
  readonly isConfirming = signal(false);
  readonly confirmedBooking = signal<PublicBookingResponse | null>(null);
  readonly isCancellingBooking = signal(false);
  readonly showCancelModal = signal(false);
  readonly showExpiredModal = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly copied = signal(false);

  readonly customerName = signal('');
  readonly customerDialCode = signal(DEFAULT_DIAL_CODE);
  readonly customerPhone = signal('');
  readonly customerEmail = signal('');

  // ---------- Grupos, duraciones y pasos ----------
  readonly isAutoMode = computed(() => this.club()?.court_selection_mode === 'by_category');
  readonly courtGroups = computed<CourtGroupPublicDTO[]>(() => this.club()?.court_groups || []);
  readonly activeGroup = computed<CourtGroupPublicDTO | null>(() => {
    const groups = this.courtGroups();
    if (!groups.length) return null;
    return groups.find((g) => g.id === this.selectedGroupId()) || groups[0];
  });
  readonly durationOptions = computed<number[]>(() => {
    const allowed = this.club()?.allowed_durations;
    return allowed && allowed.length > 0 ? [...allowed].sort((a, b) => a - b) : [60];
  });
  /** Solo se pregunta lo que el club deja elegir: si hay un único deporte o una única duración, se asume. */
  readonly choosesSport = computed(() => this.courtGroups().length > 1);
  readonly choosesDuration = computed(() => this.durationOptions().length > 1);
  readonly showSportStep = computed(() => this.choosesSport() || this.choosesDuration());
  readonly steps = computed<FlowStep[]>(() => {
    const list: FlowStep[] = ['day'];
    if (this.showSportStep()) list.push('sport');
    list.push('hour');
    if (!this.assignsCourt()) list.push('court');
    list.push('data');
    return list;
  });
  readonly activeKey = computed<FlowStep>(() => (this.currentStep() === 2 ? 'data' : this.selStep()));
  readonly groupCourts = computed(() => {
    const ids = this.activeGroup()?.court_ids;
    const courts = this.club()?.courts ?? [];
    return ids ? courts.filter((c) => ids.includes(c.id)) : courts;
  });
  /** La cancha se asigna sola cuando el club lo configura así o cuando el deporte tiene una única cancha. */
  readonly assignsCourt = computed(() => this.isAutoMode() || this.groupCourts().length <= 1);

  // ---------- Días ----------
  readonly availableDays = computed<DayOption[]>(() => {
    const days: DayOption[] = [];
    const now = new Date();
    const bHours = this.club()?.business_hours;
    const weekdays = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    for (let i = 0; i < 7; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const pythonWeekday = (d.getDay() + 6) % 7;
      const isOpen = !bHours || bHours.length === 0 || bHours.some((h) => h.weekday === pythonWeekday);
      days.push({
        dateStr,
        label: i === 0 ? 'Hoy' : weekdays[d.getDay()],
        dayNumber: d.getDate(),
        spoken: `${longDate(dateStr)}${isOpen ? '' : ', el club no abre'}`,
        isOpen
      });
    }
    return days;
  });

  readonly isCurrentDayClosed = computed(() => {
    const day = this.availableDays().find((d) => d.dateStr === this.selectedDate());
    return day ? !day.isOpen : false;
  });

  readonly closedDaysNote = computed(() => {
    const names = [
      ...new Set(
        this.availableDays()
          .filter((d) => !d.isOpen)
          .map((d) => PLURAL_WEEKDAY[parseYmd(d.dateStr).getDay()])
      )
    ];
    if (names.length === 0) return null;
    if (names.length === 1) return `Los ${names[0]} el club no abre.`;
    return `El club no abre los ${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}.`;
  });

  // ---------- Horas ----------
  private readonly groupIds = computed(() => this.activeGroup()?.court_ids ?? null);

  private readonly groupSlots = computed(() => {
    const ids = this.groupIds();
    const slots = this.allDaySlots();
    return ids ? slots.filter((s) => ids.includes(s.court_id)) : slots;
  });

  readonly distinctHours = computed<string[]>(() => {
    const set = new Set<string>();
    for (const s of this.groupSlots()) if (s.local_start_time) set.add(s.local_start_time);
    return Array.from(set);
  });

  private readonly dayOpenMinutes = computed(() => {
    const bh = this.clubHoursFor(this.selectedDate());
    return bh ? toMinutes(bh.opens_at) : 0;
  });

  readonly hourRows = computed<HourRow[]>(() => {
    const available = new Set(this.distinctHours());
    const taken = this.takenHour();
    const all = new Set<string>([...this.gridHours(), ...available]);
    if (taken) all.add(taken);

    const open = this.dayOpenMinutes();
    const now = this.nowLocal();
    const isToday = !!now && now.date === this.selectedDate();
    const nowMin = now ? toMinutes(now.time) : 0;
    const order = (h: string) => (toMinutes(h) < open ? toMinutes(h) + 1440 : toMinutes(h));

    return [...all]
      .filter((h) => !(isToday && !available.has(h) && toMinutes(h) >= open && toMinutes(h) <= nowMin))
      .sort((a, b) => order(a) - order(b))
      .map((hour) => {
        const count = this.getAvailableCountForHour(hour);
        const { time, meridiem } = clock(hour);
        return {
          hour,
          time,
          meridiem,
          count,
          price: count > 0 ? this.getPriceForHour(hour) : null,
          available: count > 0,
          taken: hour === taken && count === 0
        };
      });
  });

  readonly partRows = computed(() => this.hourRows().filter((r) => this.partOf(r.hour) === this.selectedDayPart()));
  readonly partAvailableCount = computed(() => this.partRows().filter((r) => r.available).length);
  readonly otherPart = computed(() => {
    for (const part of DAY_PARTS) {
      if (part.key === this.selectedDayPart()) continue;
      const count = this.hourRows().filter((r) => r.available && this.partOf(r.hour) === part.key).length;
      if (count > 0) return { key: part.key, count };
    }
    return null;
  });

  readonly slotsForSelectedHour = computed<PublicSlot[]>(() => {
    const hour = this.selectedHour();
    return hour ? this.allDaySlots().filter((s) => s.local_start_time === hour) : [];
  });

  readonly mapSlots = computed(() => {
    const ids = this.groupIds();
    const slots = this.slotsForSelectedHour();
    return ids ? slots.filter((s) => ids.includes(s.court_id)) : slots;
  });

  readonly selectedSlot = computed<PublicSlot | null>(() => {
    const courtId = this.selectedCourtId();
    if (!courtId) return null;
    return this.slotsForSelectedHour().find((s) => s.court_id === courtId && s.is_available) || null;
  });

  readonly isCancelled = computed(() => this.confirmedBooking()?.status === 'cancelled');

  readonly clubSubtitle = computed(() => {
    const c = this.club();
    if (!c) return '';
    const now = this.nowLocal();
    const bh = now ? this.clubHoursFor(now.date) : undefined;
    const hours = bh ? `abierto de ${clockText(bh.opens_at)} a ${clockText(bh.closes_at)}` : 'cerrado hoy';
    return `${c.city || 'Pereira'} · ${hours}`;
  });

  readonly action = computed<ActionView | null>(() => {
    if (!this.club()) return null;
    const phase = this.currentStep();
    if (phase === 3) return null;

    if (phase === 2) {
      const ready = !!(this.customerName().trim() && this.customerPhone().trim() && this.customerEmail().trim());
      return {
        label: 'Total de tu reserva',
        price: this.hold()?.price_cents ?? this.selectedSlot()?.price_cents ?? null,
        note: 'Pagas en el club',
        button: 'Confirmar reserva',
        busyLabel: 'Confirmando…',
        submit: true,
        disabled: !ready,
        busy: this.isConfirming()
      };
    }

    switch (this.selStep()) {
      case 'sport': {
        const g = this.activeGroup();
        const price = g ? Math.round((g.price_per_hour_cents * this.selectedDuration()) / 60) : null;
        return {
          label: `${g ? this.groupName(g) + ' · ' : ''}${durationLabel(this.selectedDuration())} · desde`,
          price,
          note: 'Según la hora que elijas',
          button: 'Elegir hora',
          busyLabel: 'Cargando…',
          submit: false,
          disabled: false,
          busy: false
        };
      }
      case 'hour': {
        const hour = this.selectedHour();
        const auto = this.assignsCourt();
        return {
          label: hour ? `${shortDate(this.selectedDate())} · ${clockText(hour)}` : 'Elige una hora',
          price: hour ? this.getPriceForHour(hour) : null,
          note: 'Pagas en el club',
          button: auto ? 'Apartar cancha' : 'Elegir cancha',
          busyLabel: 'Apartando…',
          submit: false,
          disabled: !hour || (auto && !this.selectedSlot()),
          busy: this.isHolding()
        };
      }
      case 'court': {
        const slot = this.selectedSlot();
        return {
          label: slot ? courtLabel(slot.court_name) : 'Elige una cancha',
          price: slot?.price_cents ?? null,
          note: 'Pagas en el club',
          button: 'Apartar cancha',
          busyLabel: 'Apartando…',
          submit: false,
          disabled: !slot,
          busy: this.isHolding()
        };
      }
      default:
        return null;
    }
  });

  readonly sidebarRows = computed(() => {
    const slot = this.selectedSlot();
    const g = this.activeGroup();
    const hour = this.selectedHour();
    const date = this.selectedDate();
    const hold = this.hold();
    const courtName = hold?.court_name || slot?.court_name;
    return [
      { label: 'Día', value: date ? longDate(date) : '—' },
      {
        label: 'Deporte',
        value: g ? `${this.groupName(g)} · ${durationLabel(this.selectedDuration())}` : durationLabel(this.selectedDuration())
      },
      {
        label: 'Hora',
        value: slot ? timeRange(slot.local_start_time, slot.local_end_time) : hour ? clockText(hour) : '—'
      },
      {
        label: 'Cancha',
        value: courtName
          ? courtLabel(courtName)
          : this.groupCourts().length === 1
            ? courtLabel(this.groupCourts()[0].name)
            : this.assignsCourt()
              ? 'Te la asignamos al apartar'
              : 'La eliges en el siguiente paso'
      }
    ];
  });

  readonly confirmationRows = computed(() => {
    const b = this.confirmedBooking();
    if (!b) return [];
    const tz = this.club()?.timezone || 'America/Bogota';
    const start = isoToLocal(b.start_time, tz);
    const end = isoToLocal(b.end_time, tz);
    return [
      { label: 'Club', value: this.club()?.name || b.club_name },
      { label: 'Cancha', value: courtLabel(b.court_name) },
      { label: 'Día', value: longDate(start.date) },
      { label: 'Hora', value: timeRange(start.time, end.time) },
      { label: 'Total', value: `${formatMoney(b.price_cents)} · se paga en el club` }
    ];
  });

  // ---------- Ciclo de vida ----------
  ngOnInit(): void {
    const today = this.availableDays()[0]?.dateStr;
    if (today) this.selectedDate.set(today);
    this.loadClubAndLayout();
  }

  loadClubAndLayout(): void {
    const clubSlug = this.slug();
    this.loadError.set(false);
    this.publicService.getClub(clubSlug).subscribe({
      next: (c) => {
        this.club.set(c);
        this.applySeo(c);

        if (c.court_groups && c.court_groups.length > 0) this.selectedGroupId.set(c.court_groups[0].id);
        if (c.allowed_durations && c.allowed_durations.length > 0) {
          this.selectedDuration.set(c.default_duration || c.allowed_durations[0]);
        }
        this.stepMinutes.set(c.slot_step_minutes && c.slot_step_minutes > 0 ? c.slot_step_minutes : 60);

        const days = this.availableDays();
        const current = days.find((d) => d.dateStr === this.selectedDate());
        if (!current || !current.isOpen) {
          const firstOpen = days.find((d) => d.isOpen);
          if (firstOpen) this.selectedDate.set(firstOpen.dateStr);
        }
        this.loadAvailability();
      },
      error: () => this.loadError.set(true)
    });

    this.publicService.getClubLayout(clubSlug).subscribe({
      next: (l) => this.layout.set(l),
      error: () => this.layout.set(null)
    });
  }

  private applySeo(c: PublicClub): void {
    const clubCity = c.city || 'Pereira';
    const sports = Array.from(new Set((c.courts ?? []).map((ct) => sportLabel(ct.sport)).filter(Boolean)));
    const sportsText = sports.length > 0 ? sports.join(', ') : 'Fútbol y Pádel';
    this.titleService.setTitle(`Alquilar cancha en ${c.name} | ${sportsText} en ${clubCity} | Kancha`);
    this.metaService.updateTag({
      name: 'description',
      content: `Reserva canchas en ${c.name} (${clubCity}, Risaralda). Disponibilidad en tiempo real, horarios libres, tarifas y confirmación instantánea sin llamadas.`
    });
    this.metaService.updateTag({ property: 'og:title', content: `${c.name}: canchas en ${clubCity}` });
    this.metaService.updateTag({
      property: 'og:description',
      content: `Consulta turnos y reserva tu cancha en ${c.name}. Rápido, fácil y en tiempo real.`
    });
    if (c.logo_url) this.metaService.updateTag({ property: 'og:image', content: c.logo_url });
  }

  loadAvailability(): void {
    const dateStr = this.selectedDate();
    const clubSlug = this.slug();
    if (!dateStr || !clubSlug) return;

    this.slotsError.set(false);
    if (this.isCurrentDayClosed()) {
      this.allDaySlots.set([]);
      this.selectedHour.set('');
      this.isLoadingSlots.set(false);
      return;
    }

    const duration = this.selectedDuration();
    const step = this.stepMinutes();

    this.isLoadingSlots.set(true);
    this.publicService.getAvailability(clubSlug, dateStr, { duration, step }).subscribe({
      next: (slots) => {
        this.allDaySlots.set(slots);
        this.isLoadingSlots.set(false);
        this.keepSelectionValid();
      },
      error: () => {
        this.isLoadingSlots.set(false);
        this.slotsError.set(true);
        this.allDaySlots.set([]);
        this.selectedHour.set('');
        this.selectedCourtId.set(null);
      }
    });
  }

  /** Conserva la hora elegida solo si sigue libre y deja visible la franja que tiene horas. */
  private keepSelectionValid(): void {
    const hours = this.distinctHours();
    const current = this.selectedHour();
    if (current && hours.includes(current)) {
      this.selectHour(current);
    } else {
      this.selectedHour.set('');
      this.selectedCourtId.set(null);
    }
    const rows = this.hourRows();
    const hasCurrent = rows.some((r) => r.available && this.partOf(r.hour) === this.selectedDayPart());
    if (!hasCurrent) {
      const first = rows.find((r) => r.available);
      if (first) this.selectedDayPart.set(this.partOf(first.hour));
    }
  }

  // ---------- Navegación entre pasos ----------
  statusOf(key: FlowStep): 'done' | 'active' | 'todo' {
    const list = this.steps();
    const idx = list.indexOf(key);
    const activeIdx = list.indexOf(this.activeKey());
    return idx < activeIdx ? 'done' : idx === activeIdx ? 'active' : 'todo';
  }

  stepTitle(key: FlowStep): string {
    return key === 'sport' && !this.choosesSport() ? '¿Cuánto tiempo juegas?' : STEP_TITLE[key];
  }

  /** "Deporte y duración", "Deporte" o "Duración" según lo que el club deja elegir. */
  sportStepName(): string {
    if (this.choosesSport() && this.choosesDuration()) return 'Deporte y duración';
    return this.choosesSport() ? 'Deporte' : 'Duración';
  }

  todoTitle(key: FlowStep): string {
    return { day: 'Día', sport: this.sportStepName(), hour: 'Hora', court: 'Cancha', data: 'Tus datos' }[key];
  }

  todoHint(key: FlowStep): string {
    switch (key) {
      case 'sport': {
        const names = this.courtGroups().map((g) => this.groupName(g).toLowerCase());
        return names.length > 1 && this.choosesSport() ? `${names.slice(0, -1).join(', ')} o ${names[names.length - 1]}` : 'Elige cuánto tiempo juegas';
      }
      case 'hour':
        return 'Ves el precio de cada hora';
      case 'court':
        return 'Eliges en el plano del club';
      case 'data':
        return 'Nombre, celular y correo. Sin crear cuenta.';
      default:
        return '';
    }
  }

  summary(key: FlowStep): { label: string; value: string } {
    switch (key) {
      case 'day':
        return { label: 'Día', value: longDate(this.selectedDate()) };
      case 'sport': {
        const g = this.activeGroup();
        const parts = [
          this.choosesSport() && g ? this.groupName(g) : null,
          this.choosesDuration() || !this.choosesSport() ? durationLabel(this.selectedDuration()) : null
        ].filter(Boolean);
        return { label: this.sportStepName(), value: parts.join(' · ') };
      }
      case 'hour': {
        const slot = this.slotsForSelectedHour()[0];
        const hour = this.selectedHour();
        return {
          label: 'Hora',
          value: slot ? timeRange(slot.local_start_time, slot.local_end_time) : hour ? clockText(hour) : '—'
        };
      }
      case 'court': {
        const slot = this.selectedSlot();
        return { label: 'Cancha', value: slot ? courtLabel(slot.court_name) : '—' };
      }
      default:
        return { label: 'Tus datos', value: '' };
    }
  }

  goToStep(key: FlowStep): void {
    if (key === 'data') return;
    if (this.currentStep() === 2) this.releaseHold();
    this.currentStep.set(1);
    this.errorMessage.set(null);
    this.selStep.set(key);
  }

  back(): void {
    if (this.currentStep() === 2) {
      this.cancelHoldAndGoBack();
      return;
    }
    const list = this.steps();
    const idx = list.indexOf(this.selStep());
    if (idx > 0) this.selStep.set(list[idx - 1] as SelStep);
    else this.router.navigateByUrl('/');
  }

  private next(from: SelStep): void {
    const list = this.steps();
    const target = list[list.indexOf(from) + 1];
    if (!target) return;
    if (target === 'data') this.proceedToHold();
    else this.selStep.set(target);
  }

  /** El botón de envío del formulario lo resuelve el navegador; los demás avanzan de paso. */
  onActionClick(isSubmit: boolean): void {
    if (!isSubmit) this.onAction();
  }

  onAction(): void {
    const step = this.selStep();
    if (this.currentStep() === 1 && step !== 'day') this.next(step);
  }

  // ---------- Acciones de selección ----------
  pickDay(day: DayOption): void {
    if (!day.isOpen) return;
    this.selectDate(day.dateStr);
    this.next('day');
  }

  selectDate(d: string): void {
    const day = this.availableDays().find((opt) => opt.dateStr === d);
    if (day && !day.isOpen) return;
    this.selectedDate.set(d);
    this.selectedCourtId.set(null);
    this.selectedHour.set('');
    this.takenHour.set(null);
    this.loadAvailability();
  }

  selectDuration(minutes: number): void {
    this.selectedDuration.set(minutes);
    this.selectedCourtId.set(null);
    this.takenHour.set(null);
    this.loadAvailability();
    // Si la duración es la única decisión del paso, avanzamos sola, como al elegir el día.
    if (!this.choosesSport()) this.next('sport');
  }

  selectGroup(groupId: string): void {
    this.selectedGroupId.set(groupId);
    this.selectedCourtId.set(null);
    this.takenHour.set(null);
    this.keepSelectionValid();
    // Si el deporte es la única decisión del paso, avanzamos sola.
    if (!this.choosesDuration()) this.next('sport');
  }

  selectHour(h: string): void {
    this.selectedHour.set(h);
    this.takenHour.set(null);
    this.errorMessage.set(null);
    if (this.assignsCourt()) {
      const ids = this.groupIds();
      const free = this.allDaySlots().find(
        (s) => s.local_start_time === h && (!ids || ids.includes(s.court_id)) && s.is_available
      );
      this.selectedCourtId.set(free ? free.court_id : null);
    } else {
      this.selectedCourtId.set(null);
    }
  }

  /** Al tocar una hora el flujo avanza solo: a elegir cancha, o a apartarla si se asigna sola. */
  pickHour(h: string): void {
    this.selectHour(h);
    if (!this.assignsCourt() || this.selectedSlot()) this.next('hour');
  }

  /** Al tocar una cancha se aparta de una vez y pasa a tus datos. */
  pickCourt(courtId: string): void {
    this.onCourtSelect(courtId);
    if (this.selectedSlot()) this.next('court');
  }

  onCourtSelect(courtId: string): void {
    this.selectedCourtId.set(courtId);
  }

  // ---------- Consultas para la plantilla ----------
  private clubHoursFor(ymd: string) {
    if (!ymd) return undefined;
    const weekday = (parseYmd(ymd).getDay() + 6) % 7;
    return this.club()?.business_hours?.find((h) => h.weekday === weekday);
  }

  private nowLocal(): { date: string; time: string } | null {
    const tz = this.club()?.timezone;
    return tz ? isoToLocal(new Date().toISOString(), tz) : null;
  }

  private gridHours(): string[] {
    const bh = this.clubHoursFor(this.selectedDate());
    if (!bh) return [];
    const open = toMinutes(bh.opens_at);
    let close = toMinutes(bh.closes_at);
    if (bh.closes_next_day || close <= open) close += 1440;
    const duration = this.selectedDuration();
    const step = this.stepMinutes();
    const out: string[] = [];
    for (let m = open; m + duration <= close; m += step) out.push(fromMinutes(m));
    return out;
  }

  partOf(hhmm: string): DayPart {
    const m = toMinutes(hhmm);
    if (m >= 360 && m < 720) return 'morning';
    if (m >= 720 && m < 1080) return 'afternoon';
    return 'night';
  }

  partLabel(part: DayPart): string {
    return DAY_PARTS.find((p) => p.key === part)?.label ?? '';
  }

  rowNote(row: HourRow): string {
    if (row.taken) return 'Alguien la acaba de tomar';
    if (!row.available) return 'Sin cupos';
    const base = row.count === 1 ? 'Queda 1' : `${row.count} libres`;
    return this.selectedHour() === row.hour ? `${base} · elegida` : base;
  }

  getAvailableCountForHour(hour: string): number {
    return this.groupSlots().filter((s) => s.local_start_time === hour && s.is_available).length;
  }

  getPriceForHour(hour: string): number | null {
    const slot = this.groupSlots().find((s) => s.local_start_time === hour);
    return slot ? slot.price_cents : null;
  }

  getSlotForCourt(courtId: string): PublicSlot | undefined {
    return this.slotsForSelectedHour().find((s) => s.court_id === courtId);
  }

  groupName(g: CourtGroupPublicDTO): string {
    const base = sportLabel(g.sport);
    const duplicated = this.courtGroups().filter((other) => sportLabel(other.sport) === base).length > 1;
    return duplicated ? `${base} (${this.formatPlayerFormat(g.player_format)})` : base;
  }

  groupDetail(g: CourtGroupPublicDTO): string {
    const count = `${g.court_count} ${g.court_count === 1 ? 'cancha' : 'canchas'}`;
    return g.is_covered ? `${count} · techada` : count;
  }

  groupIcon(g: CourtGroupPublicDTO): IconName {
    return sportCategoryIcon(sportCategory(g.sport));
  }

  holdCourtTitle(): string {
    const name = this.hold()?.court_name || this.selectedSlot()?.court_name || 'cancha';
    return name.replace(/\s*\(.*\)\s*$/, '');
  }

  holdSummaryLeft(): string {
    const slot = this.selectedSlot();
    const date = this.selectedDate();
    return slot ? `${shortDate(date)} · ${timeRange(slot.local_start_time, slot.local_end_time)}` : shortDate(date);
  }

  holdSummaryRight(): string {
    const name = this.hold()?.court_name || this.selectedSlot()?.court_name;
    return name ? courtLabel(name) : '';
  }

  clubWhatsAppUrl(): string | null {
    const phone = this.club()?.phone;
    if (!phone) return null;
    const clean = phone.replace(/\D/g, '');
    if (!clean) return null;
    const msg = encodeURIComponent('Hola, vengo de Kancha y quiero consultar sobre una reserva.');
    return `https://wa.me/${clean.length === 10 ? '57' + clean : clean}?text=${msg}`;
  }

  announcementWhatsAppUrl(ann: ClubAnnouncement): string {
    if (!ann.action_phone) return '#';
    const clean = ann.action_phone.replace(/\D/g, '');
    const phone = clean.length === 10 ? `57${clean}` : clean;
    const msg = encodeURIComponent(`Hola, vengo de Kancha y quiero información sobre: ${ann.title}`);
    return `https://wa.me/${phone}?text=${msg}`;
  }

  // ---------- Apartado y confirmación ----------
  proceedToHold(): void {
    const slot = this.selectedSlot();
    const clubSlug = this.slug();
    if (!slot || !clubSlug) return;

    this.errorMessage.set(null);
    this.isHolding.set(true);
    const payload: { start_time: string; duration_minutes: number; group_id?: string; court_id?: string } = {
      start_time: slot.start_time,
      duration_minutes: slot.duration_minutes
    };
    if (this.isAutoMode()) payload.group_id = this.activeGroup()?.id;
    else payload.court_id = slot.court_id;

    this.publicService.createHold(clubSlug, payload).subscribe({
      next: (holdRes) => {
        this.hold.set(holdRes);
        if (holdRes.court_id) this.selectedCourtId.set(holdRes.court_id);
        this.isHolding.set(false);
        this.currentStep.set(2);
      },
      error: (err) => {
        this.isHolding.set(false);
        if (err.status === 409) {
          // Otra persona tomó la hora mientras elegías.
          this.takenHour.set(this.selectedHour());
          this.selectedHour.set('');
          this.selectedCourtId.set(null);
          this.selStep.set('hour');
          this.loadAvailability();
          return;
        }
        this.errorMessage.set(this.errorText(err, 'No pudimos apartar la cancha. Intenta de nuevo.'));
        this.loadAvailability();
      }
    });
  }

  confirmBooking(): void {
    const currentHold = this.hold();
    const clubSlug = this.slug();
    if (!currentHold || !clubSlug || this.isConfirming()) return;

    this.errorMessage.set(null);
    this.isConfirming.set(true);
    const idempotencyKey = 'idemp-' + Math.random().toString(36).substring(2) + Date.now();
    const rawPhone = this.customerPhone().trim();
    const phone = rawPhone.startsWith('+') ? rawPhone : `${this.customerDialCode()} ${rawPhone}`.trim();

    this.publicService
      .confirmBooking(clubSlug, idempotencyKey, {
        hold_id: currentHold.hold_id,
        customer_name: this.customerName().trim(),
        customer_phone: phone,
        customer_email: this.customerEmail().trim()
      })
      .subscribe({
        next: (booking) => {
          this.confirmedBooking.set(booking);
          this.isConfirming.set(false);
          this.currentStep.set(3);
        },
        error: (err) => {
          this.isConfirming.set(false);
          this.errorMessage.set(this.errorText(err, 'No pudimos confirmar la reserva. Intenta de nuevo.'));
        }
      });
  }

  handleCancelConfirmedBooking(): void {
    const booking = this.confirmedBooking();
    if (!booking) return;

    this.isCancellingBooking.set(true);
    this.publicService.cancelBooking(booking.code, 'Cancelada por el cliente desde el portal web').subscribe({
      next: (updated) => {
        this.isCancellingBooking.set(false);
        this.showCancelModal.set(false);
        this.confirmedBooking.update((b) => (b ? { ...b, status: updated.status } : b));
      },
      error: (err) => {
        this.isCancellingBooking.set(false);
        this.showCancelModal.set(false);
        this.errorMessage.set(this.errorText(err, 'No pudimos cancelar la reserva. Intenta de nuevo.'));
      }
    });
  }

  private releaseHold(): void {
    const current = this.hold();
    if (current?.hold_id) this.publicService.releaseHold(current.hold_id).subscribe({ error: () => {} });
    this.hold.set(null);
  }

  cancelHoldAndGoBack(): void {
    this.releaseHold();
    this.currentStep.set(1);
    this.errorMessage.set(null);
    this.loadAvailability();
  }

  onHoldExpired(): void {
    this.releaseHold();
    this.currentStep.set(1);
    this.selStep.set('hour');
    this.selectedCourtId.set(null);
    this.showExpiredModal.set(true);
    this.loadAvailability();
  }

  resetWizard(): void {
    this.currentStep.set(1);
    this.selStep.set('day');
    this.hold.set(null);
    this.confirmedBooking.set(null);
    this.selectedCourtId.set(null);
    this.selectedHour.set('');
    this.errorMessage.set(null);
    this.customerName.set('');
    this.customerPhone.set('');
    this.customerEmail.set('');
    this.loadAvailability();
  }

  private errorText(err: { error?: { detail?: unknown } }, fallback: string): string {
    const detail = err?.error?.detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) {
      return detail.map((d: { msg?: string }) => d.msg).filter(Boolean).join(' · ') || fallback;
    }
    return fallback;
  }

  // ---------- Compartir y calendario ----------
  readonly calendarAvailable = canAddToCalendar();

  async copyCode(): Promise<void> {
    const code = this.confirmedBooking()?.code;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    } catch {
      this.errorMessage.set('No pudimos copiar el código. Selecciónalo y cópialo a mano.');
    }
  }

  whatsAppShareUrl(): string {
    const b = this.confirmedBooking();
    return b ? bookingShareUrl(b, this.club()?.name || b.club_name, this.club()?.timezone) : '#';
  }

  downloadIcs(): void {
    const b = this.confirmedBooking();
    if (b) addBookingToCalendar(b, this.club()?.name || b.club_name);
  }

  formatPlayerFormat(fmt: string): string {
    const map: Record<string, string> = {
      '5x5': 'Fútbol 5',
      '6x6': 'Fútbol 6',
      '7x7': 'Fútbol 7',
      '8x8': 'Fútbol 8',
      '9x9': 'Fútbol 9',
      '11x11': 'Fútbol 11',
      doubles: 'Dobles',
      singles: 'Individual',
      '3x3': '3 vs 3',
      '2x2': '2 vs 2',
      custom: 'Libre'
    };
    return map[fmt] ?? fmt;
  }

  formatSurface(surface: string): string {
    const map: Record<string, string> = {
      synthetic_grass: 'Césped sintético',
      turf: 'Gramilla',
      clay: 'Polvo de ladrillo',
      hard_court: 'Pista dura',
      wood: 'Madera',
      rubber: 'Poliuretano',
      sand: 'Arena'
    };
    return map[surface] ?? surface;
  }
}
