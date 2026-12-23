import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild
} from '@angular/core';

import { AdminBlock, AdminBooking, AdminCourt, BusinessHoursAdminResponse } from '../../services/club-admin.service';
import {
  clock,
  clockText,
  courtParts,
  formatMoney,
  fromMinutes,
  isoToLocal,
  parseYmd,
  shortDate,
  timeRangeShort,
  toMinutes
} from '../../../../shared/format';
import { sportCategory, sportCategoryLabel } from '../../../../shared/sports';
import { IconName } from '../../../../shared/ui/icons';
import { blockKindInfo } from '../../../../shared/block-kinds';
import { KIconComponent } from '../../../../shared/ui/k-icon.component';
import { KStatus, KStatusTagComponent } from '../../../../shared/ui/k-status-tag.component';

export type TimelineViewMode = 'day' | 'week' | 'list';

const TZ = 'America/Bogota';
const OFFSET = '-05:00';
const HOUR_PX_DESKTOP = 92;
const HOUR_PX_MOBILE = 56;
const DAY_MS = 86_400_000;

type BlockClass = 'confirmada' | 'pagada' | 'apartada' | 'completada' | 'noasistio' | 'cancelada' | 'bloqueo';

/** Una reserva o un bloqueo, listo para pintarse en la agenda. */
interface Entry {
  key: string;
  kind: 'booking' | 'block';
  courtId: string | null;
  startMs: number;
  endMs: number;
  startTime: string; // HH:mm local
  endTime: string;
  cls: BlockClass;
  badge: string;
  title: string;
  meta: string;
  statusTag: KStatus | null;
  payTag: KStatus | null;
  origin: IconName | null;
  originLabel: string;
  /** Solo bloqueos: motivo (ícono + nombre) y la descripción que escribió el club. */
  kindIcon?: IconName;
  kindLabel?: string;
  reason?: string;
  booking?: AdminBooking;
  block?: AdminBlock;
}

interface GridItem {
  entry: Entry;
  top: number;
  height: number;
  compact: boolean;
}

interface GridColumn {
  court: AdminCourt;
  items: GridItem[];
}

interface WeekDay {
  dateStr: string;
  label: string;
  number: number;
  isToday: boolean;
  isSelected: boolean;
  entries: Entry[];
}

@Component({
  selector: 'app-club-timeline-view',
  standalone: true,
  imports: [NgTemplateOutlet, KIconComponent, KStatusTagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="flex flex-col gap-2 lg:gap-4">
      <!-- Barra de la agenda -->
      <div class="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-4">
        <div class="hidden min-w-0 lg:block">
          <p class="m-0 truncate text-label font-semibold text-ink-muted">{{ clubName() }} · Agenda</p>
          <h1 class="m-0 font-display text-display-lg uppercase leading-none">{{ dateTitle() }}</h1>
        </div>

        <div class="flex items-center gap-2">
          <button type="button" class="k-btn k-btn--secondary k-btn--icon" aria-label="Día anterior" (click)="dayChanged.emit(-1)">
            <k-icon name="chevron-left" />
          </button>
          <h1 class="m-0 min-w-0 flex-1 truncate text-center font-display text-display-sm uppercase lg:hidden">
            {{ dateTitle() }}@if (isToday()) { · Hoy }
          </h1>
          <button type="button" class="k-btn k-btn--secondary hidden lg:inline-flex" [attr.aria-pressed]="isToday()" (click)="todayClicked.emit()">Hoy</button>
          <button type="button" class="k-btn k-btn--secondary k-btn--icon" aria-label="Día siguiente" (click)="dayChanged.emit(1)">
            <k-icon name="chevron-right" />
          </button>
          <button type="button" class="k-btn k-btn--secondary k-btn--icon lg:hidden" aria-label="Buscar cliente o código" [attr.aria-pressed]="searchOpen()" (click)="searchOpen.set(!searchOpen())">
            <k-icon name="search" />
          </button>
          <button type="button" class="k-btn k-btn--secondary k-btn--icon lg:hidden" aria-label="Actualizar la agenda" (click)="refreshClicked.emit()">
            <k-icon name="refresh" [class]="isSyncing() ? 'animate-spin' : ''" />
          </button>
        </div>

        <div class="flex gap-2 lg:contents">
          <div class="k-seg min-w-0 flex-1 lg:w-64 lg:flex-none" role="tablist" aria-label="Vista de la agenda">
            @for (mode of modes; track mode.key) {
              <button type="button" role="tab" [attr.aria-selected]="viewMode() === mode.key" (click)="viewMode.set(mode.key)">{{ mode.label }}</button>
            }
          </div>
          <button type="button" class="k-btn k-btn--secondary shrink-0 lg:hidden" (click)="openBlockModal.emit()">
            <k-icon name="lock" [size]="18" /> Bloquear
          </button>
        </div>

        <div class="items-center gap-2 lg:ml-auto lg:flex" [class]="searchOpen() || searchQuery() ? 'flex' : 'hidden'">
          <label class="k-input flex min-w-0 flex-1 items-center gap-2 text-ink-muted focus-within:outline-3 focus-within:outline-brand-600 lg:w-72 lg:flex-none">
            <k-icon name="search" />
            <input
              type="search"
              class="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-muted"
              placeholder="Buscar cliente o código"
              aria-label="Buscar cliente o código"
              [value]="searchQuery()"
              (input)="searchQuery.set($any($event.target).value)"
            />
          </label>
          <button type="button" class="k-btn k-btn--secondary k-btn--icon hidden lg:inline-flex" aria-label="Actualizar la agenda" (click)="refreshClicked.emit()">
            <k-icon name="refresh" [class]="isSyncing() ? 'animate-spin' : ''" />
          </button>
          <div class="hidden lg:block"><ng-content select="[toolbar-end]" /></div>
          <button type="button" class="k-btn k-btn--secondary hidden whitespace-nowrap lg:inline-flex" (click)="openBlockModal.emit()">
            <k-icon name="lock" /> Bloquear
          </button>
          <button type="button" class="k-btn k-btn--primary hidden whitespace-nowrap lg:inline-flex" (click)="openNewBookingModal.emit()">
            <k-icon name="plus" /> Nueva reserva
          </button>
        </div>
      </div>

      <!-- Resumen del día -->
      <div class="flex flex-wrap items-center gap-x-4 gap-y-0 rounded-lg border border-line bg-surface-raised px-3 py-1.5 lg:px-4 lg:py-3">
        <p class="m-0 text-label text-ink-muted lg:text-body"><b class="k-num font-display text-display-sm text-ink lg:text-display-md">{{ summary().count }}</b> {{ summary().count === 1 ? 'reserva' : 'reservas' }}{{ isToday() ? ' hoy' : '' }}</p>
        <p class="m-0 text-label text-ink-muted lg:text-body">Por cobrar <b class="k-num font-display text-display-sm text-pendiente-fg lg:text-display-md">{{ money(summary().pending) }}</b></p>
        <p class="m-0 text-label text-ink-muted lg:text-body">Cobrado <b class="k-num font-display text-display-sm text-pagado-fg lg:text-display-md">{{ money(summary().paid) }}</b></p>
        @if (summary().held > 0) {
          <p class="m-0 flex items-center gap-2 text-body text-apartada-fg">
            <k-icon name="hourglass" [size]="18" />
            {{ summary().held === 1 ? '1 apartada esperando datos' : summary().held + ' apartadas esperando datos' }}
          </p>
        }
        @if (summary().blocks > 0) {
          <p class="m-0 flex items-center gap-2 text-body text-ink-muted"><k-icon name="lock" [size]="18" /> {{ summary().blocks }} {{ summary().blocks === 1 ? 'bloqueo' : 'bloqueos' }}</p>
        }
      </div>

      <!-- Filtro por cancha -->
      @if (courtOptions().length > 1) {
        <div role="group" aria-label="Filtrar por cancha" class="-mx-4 gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex lg:px-0" [class]="viewMode() === 'day' ? 'hidden' : 'flex'">
          <button
            type="button"
            class="inline-flex min-h-10 lg:min-h-11 shrink-0 items-center rounded-full px-4 text-body-strong"
            [class]="courtFilter() === 'all' ? 'bg-ink text-surface-raised' : 'border border-line bg-surface-raised'"
            [attr.aria-pressed]="courtFilter() === 'all'"
            (click)="courtFilter.set('all')"
          >Todas</button>
          @for (opt of courtOptions(); track opt.id) {
            <button
              type="button"
              class="inline-flex min-h-10 lg:min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-body-strong"
              [class]="courtFilter() === opt.id ? 'bg-ink text-surface-raised' : 'border border-line bg-surface-raised'"
              [attr.aria-pressed]="courtFilter() === opt.id"
              (click)="courtFilter.set(opt.id)"
            >{{ opt.badge }} <span class="font-normal">{{ opt.sport }}</span></button>
          }
        </div>
      }

      @if (viewMode() !== 'week') {
        <nav class="flex items-stretch gap-1" aria-label="Días de la semana">
          <button type="button" class="k-btn k-btn--ghost k-btn--icon shrink-0 px-0!" aria-label="Semana anterior" (click)="dayChanged.emit(-7)">
            <k-icon name="chevron-left" />
          </button>
          <div class="grid min-w-0 flex-1 grid-cols-7 gap-1">
            @for (day of weekDays(); track day.dateStr) {
              <button
                type="button"
                class="flex min-h-14 min-w-0 flex-col items-center justify-center rounded-lg border px-0.5 py-1 text-center"
                [class]="day.isSelected ? 'border-ink bg-ink text-surface-raised' : day.isToday ? 'border-brand-600 bg-surface-raised text-ink' : 'border-line bg-surface-raised text-ink'"
                [attr.aria-current]="day.isSelected ? 'date' : null"
                (click)="dateSelected.emit(day.dateStr)"
              >
                <span class="text-label font-semibold">{{ day.label }}</span>
                <span class="k-num font-display text-display-md leading-none">{{ day.number }}</span>
                <span class="flex h-4 items-center gap-1 text-caption" [class]="day.isSelected ? 'text-surface-raised/80' : 'text-ink-muted'">
                  @if (day.isToday) { Hoy } @if (bookingCountOf(day) > 0) { <span class="size-2 rounded-full bg-brand-600" [class]="day.isSelected ? 'bg-surface-raised!' : ''" aria-hidden="true"></span><span class="sr-only">{{ bookingCountOf(day) }} {{ bookingCountOf(day) === 1 ? 'reserva' : 'reservas' }}</span> }
                </span>
              </button>
            }
          </div>
          <button type="button" class="k-btn k-btn--ghost k-btn--icon shrink-0 px-0!" aria-label="Semana siguiente" (click)="dayChanged.emit(7)">
            <k-icon name="chevron-right" />
          </button>
        </nav>
      }

      @if (isClosedDay()) {
        <div class="k-alert k-alert--warning"><k-icon name="lock" /> <span>El club no abre este día según los horarios configurados.</span></div>
      }

      <!-- ===================== RESULTADOS DE BÚSQUEDA ===================== -->
      @if (searchQuery().trim()) {
        <section aria-label="Resultados de la búsqueda" class="flex flex-col gap-2">
          <p class="m-0 text-body text-ink-muted">{{ searchResults().length }} {{ searchResults().length === 1 ? 'resultado' : 'resultados' }} entre las reservas cargadas</p>
          @for (e of searchResults(); track e.key) {
            <div class="flex flex-col gap-1">
              <span class="text-label font-semibold text-ink-muted">{{ dayLabel(e) }}</span>
              <ng-container *ngTemplateOutlet="entryCard; context: { $implicit: e }" />
            </div>
          } @empty {
            <p class="k-alert k-alert--info m-0"><k-icon name="info" /> <span>No encontramos reservas con esa búsqueda en estos días.</span></p>
          }
        </section>
      } @else {
        @switch (viewMode()) {
          @case ('day') {
            <!-- Escritorio: cuadrícula por cancha -->
            <section #gridScroller class="overflow-x-auto rounded-lg border border-line bg-surface-raised lg:max-h-[calc(100dvh-16rem)] lg:overflow-auto" aria-label="Agenda del día por cancha">
              @if (columns().length === 0) {
                <p class="m-0 p-4 lg:p-6 text-body text-ink-muted">No hay canchas activas para mostrar.</p>
              } @else {
                <div class="relative grid min-w-fit" [style.grid-template-columns]="timeColPx() + 'px repeat(' + columns().length + ', minmax(' + colMinPx() + 'px, 1fr))'">
                  <div class="sticky left-0 top-0 z-30 h-10 border-b border-line bg-surface-raised lg:h-14"></div>
                  @for (col of columns(); track col.court.id) {
                    <div class="sticky top-0 z-20 h-10 border-b border-l border-line bg-surface-raised px-2 py-0.5 lg:h-14 lg:px-3 lg:py-1.5">
                      <p class="m-0 truncate font-display text-title leading-tight uppercase lg:text-display-sm"><span class="lg:hidden">{{ courtBadge(col.court.name) }}</span><span class="hidden lg:inline">{{ courtTitle(col.court.name) }}</span></p>
                      <p class="m-0 truncate text-caption text-ink-muted"><span class="lg:hidden">{{ sportName(col.court.sport) }}</span><span class="hidden lg:inline">{{ courtDetail(col.court) }} · {{ money(col.court.price_per_hour_cents) }}/h</span></p>
                    </div>
                  }

                  <div class="sticky left-0 z-10 bg-surface-raised" [style.height.px]="gridHeight()">
                    @for (h of hourRows(); track h) {
                      <span class="k-num absolute right-2.5 whitespace-nowrap text-caption leading-none text-ink-muted lg:right-3.5" [style.transform]="h !== hourRows()[0] ? 'translateY(-50%)' : null" [style.top.px]="(h * 60 - gridRange().start) * hourPx() / 60"><span class="lg:hidden">{{ hourShort(h) }}</span><span class="hidden lg:inline">{{ hourLabel(h) }}</span></span>
                      <span class="absolute right-0 w-2 border-t border-line-strong" aria-hidden="true" [style.top.px]="(h * 60 - gridRange().start) * hourPx() / 60"></span>
                    }
                  </div>

                  @for (col of columns(); track col.court.id) {
                    <div class="relative border-l border-line" [style.height.px]="gridHeight()">
                      @for (h of hourRows(); track h) {
                        <button
                          type="button"
                          class="group absolute inset-x-0 flex items-center justify-center border-t border-line lg:items-start lg:pt-1 text-brand-600 hover:bg-accent-100 focus-visible:bg-accent-100"
                          [style.top.px]="(h * 60 - gridRange().start) * hourPx() / 60"
                          [style.height.px]="hourPx()"
                          [attr.aria-label]="'Reservar ' + col.court.name + ' a las ' + hourLabel(h)"
                          (click)="slotClicked.emit({ courtId: col.court.id, hourStr: hourValue(h), dateStr: currentDate() })"
                        >
                          <span class="flex items-center gap-1 text-caption font-semibold opacity-70 lg:invisible lg:text-label lg:opacity-100 lg:group-hover:visible lg:group-focus-visible:visible"><k-icon name="plus" [size]="16" /> <span class="lg:hidden">Libre</span><span class="hidden lg:inline">Reservar {{ hourLabel(h) }}</span></span>
                        </button>
                      }
                      @for (item of col.items; track item.entry.key) {
                        <ng-container *ngTemplateOutlet="gridBlock; context: { $implicit: item }" />
                      }
                    </div>
                  }

                  @if (nowTop() !== null) {
                    <div class="pointer-events-none absolute right-0 z-[15] flex items-center" [style.left.px]="timeColPx()" [style.top.px]="nowTop()! + headerPx()" aria-hidden="true">
                      <span class="-ml-1 size-2.5 rounded-full bg-ink"></span>
                      <span class="h-0.5 flex-1 bg-ink"></span>
                    </div>
                  }
                </div>
              }
            </section>

            <p class="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-ink-muted lg:hidden">
              <span class="flex items-center gap-1"><k-icon name="plus" [size]="14" /> Libre: toca para reservar</span>
              <span class="flex items-center gap-1"><k-icon name="clock" [size]="14" /> Pago pendiente</span>
            </p>
            <ng-container *ngTemplateOutlet="dayList" />
          }

          @case ('list') {
            <ng-container *ngTemplateOutlet="dayList" />
          }

          @case ('week') {
            <section class="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-7" aria-label="Agenda de la semana">
              @for (day of weekDays(); track day.dateStr) {
                <div class="flex flex-col gap-2 rounded-lg border bg-surface-raised p-3" [class]="day.isSelected ? 'border-brand-600' : 'border-line'">
                  <button type="button" class="flex items-baseline justify-between gap-2 text-left" (click)="dateSelected.emit(day.dateStr)">
                    <span class="font-display text-display-sm uppercase">{{ day.label }} {{ day.number }}</span>
                    <span class="text-caption text-ink-muted">{{ day.isToday ? 'Hoy · ' : '' }}{{ day.entries.length }} {{ day.entries.length === 1 ? 'turno' : 'turnos' }}</span>
                  </button>
                  @for (e of day.entries; track e.key) {
                    <ng-container *ngTemplateOutlet="entryCard; context: { $implicit: e, compact: true }" />
                  } @empty {
                    <p class="m-0 text-label text-ink-muted">Sin reservas</p>
                  }
                </div>
              }
            </section>
          }
        }
      }

      <p class="m-0 hidden flex-wrap items-center gap-x-4 gap-y-1 text-label text-ink-muted lg:flex">
        <span class="flex items-center gap-1.5"><k-icon name="globe" [size]="16" /> Web</span>
        <span class="flex items-center gap-1.5"><k-icon name="store" [size]="16" /> Mostrador</span>
        <span class="flex items-center gap-1.5"><k-icon name="user" [size]="16" /> Admin</span>
        <span>La línea negra marca la hora actual</span>
      </p>
    </div>

    <!-- Reservas del día: lista con filtros por origen y orden -->
    <ng-template #dayList>
      <section class="flex flex-col gap-2 rounded-lg border border-line bg-surface-raised p-2.5 lg:gap-3 lg:p-5" aria-labelledby="rd-titulo">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h2 id="rd-titulo" class="m-0 font-display text-display-sm uppercase lg:text-display-md">Reservas del día</h2>
          <span class="k-chip">{{ dayBookings().length }}</span>
          <span class="k-tag bg-pagado-bg text-pagado-fg"><k-icon name="circle-check" [size]="16" /> Pagado {{ money(paidTotal()) }}</span>
        </div>

        <div class="flex gap-1.5" role="tablist" aria-label="Origen de la reserva">
          @for (o of originOptions(); track o.key) {
            <button
              type="button" role="tab"
              class="inline-flex min-h-9 min-w-0 flex-1 items-center justify-center gap-1 rounded-full border px-2 text-label"
              [class]="originFilter() === o.key ? 'border-ink bg-ink text-surface-raised' : 'border-line bg-surface-raised'"
              [attr.aria-selected]="originFilter() === o.key"
              (click)="originFilter.set(o.key)"
            >
              <k-icon [name]="o.icon" [size]="16" /> <span class="max-sm:hidden">{{ o.label }}</span><span class="sm:hidden">{{ o.short }}</span> <span class="text-caption opacity-80">{{ o.count }}</span>
            </button>
          }
        </div>

        <button type="button" class="inline-flex min-h-10 items-center gap-1.5 self-start rounded-md px-1 text-label text-ink-muted" (click)="sortMode.set(sortMode() === 'recent' ? 'time' : 'recent')">
          <k-icon name="list" [size]="16" /> Orden: <b class="text-ink">{{ sortMode() === 'recent' ? 'más recientes' : 'por horario' }}</b> · cambiar
        </button>

        @if (listItems().length === 0) {
          <div class="flex flex-col items-center gap-2 py-4 text-center">
            <span class="flex size-10 items-center justify-center rounded-full bg-surface-sunken text-ink-muted"><k-icon name="calendar" [size]="20" /></span>
            <p class="m-0 text-body-strong">No hay reservas {{ originFilter() === 'all' ? 'este día' : 'con ese filtro' }}</p>
            <button type="button" class="k-btn k-btn--primary" (click)="openNewBookingModal.emit()"><k-icon name="plus" /> Nueva reserva</button>
          </div>
        } @else {
          <ul class="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-1.5 p-0 lg:grid-cols-2 lg:gap-2 2xl:grid-cols-3">
            @for (e of listItems(); track e.key) {
              <li>
                <button type="button" class="flex w-full flex-col gap-1 rounded-lg border border-line bg-surface-raised px-2.5 py-2 text-left hover:bg-surface" (click)="selectBooking.emit(e.booking!)">
                  <span class="flex items-baseline justify-between gap-2">
                    <span class="min-w-0 truncate text-body-strong">{{ e.title }}</span>
                    <span class="k-num shrink-0 text-body-strong">{{ money(e.booking!.price_cents) }}</span>
                  </span>
                  <span class="flex items-center gap-1.5 text-label text-ink-muted">
                    <span class="inline-flex h-6 shrink-0 items-center justify-center rounded-md bg-ink px-1.5 text-caption font-bold text-surface-raised">{{ e.badge }}</span>
                    <span class="k-num min-w-0 truncate"><b class="font-semibold text-ink">{{ timeRangeShort(e.startTime, e.endTime) }}</b> · {{ courtTitle(e.booking!.court_name) }}</span>
                  </span>
                  <span class="flex flex-wrap items-center gap-1">
                    @if (e.origin) {
                      <span class="k-tag shrink-0" [class]="originClass(e.booking!)"><k-icon [name]="e.origin" [size]="14" /> {{ originName(e.booking!) }}</span>
                    }
                    @if (e.statusTag) { <k-status-tag [status]="e.statusTag" /> }
                    @if (e.payTag) { <k-status-tag [status]="e.payTag" /> }
                  </span>
                  <span class="text-caption text-ink-muted"><span class="k-num">#{{ e.booking!.code }}</span>@if (createdText(e.booking!); as created) { · Creada {{ created }} }</span>
                </button>
                @if (e.booking!.status === 'confirmed' || (e.booking!.status === 'completed' && e.booking!.payment_status !== 'paid')) {
                  <div class="mt-1 flex flex-wrap items-center gap-1">
                    @if (e.booking!.payment_status !== 'paid') {
                      <button type="button" class="k-btn k-btn--secondary h-9! min-h-9! gap-1! px-2.5! text-label!" (click)="quickPay.emit(e.booking!)"><k-icon name="circle-check" [size]="18" /> Pagada</button>
                    }
                    @if (e.booking!.status === 'confirmed') {
                      <button type="button" class="k-btn k-btn--secondary h-9! min-h-9! gap-1! px-2.5! text-label!" (click)="quickStatus.emit({ booking: e.booking!, status: 'completed' })"><k-icon name="check-check" [size]="18" /> Asistió</button>
                      <button type="button" class="k-btn k-btn--secondary h-9! min-h-9! gap-1! px-2.5! text-label!" (click)="quickStatus.emit({ booking: e.booking!, status: 'no_show' })"><k-icon name="circle-slash" [size]="18" /> No asistió</button>
                    }
                  </div>
                }
              </li>
            }
          </ul>
        }
      </section>
    </ng-template>

    <!-- Tarjeta de reserva o bloqueo (listas) -->
    <ng-template #entryCard let-e let-compact="compact">
      @if (e.kind === 'booking') {
        <button type="button" class="k-block w-full" [class]="'k-block--' + e.cls" (click)="selectBooking.emit(e.booking)">
          <span class="flex items-center gap-3">
            @if (!compact) {
              <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-ink text-label font-bold text-surface-raised">{{ e.badge }}</span>
            }
            <span class="min-w-0 flex-1">
              <span class="flex items-center justify-between gap-2">
                <span class="k-block__name">{{ e.title }}</span>
                @if (e.origin) {
                  <span class="k-tag shrink-0" [class]="originClass(e.booking)"><k-icon [name]="e.origin" [size]="14" /> {{ originName(e.booking) }}</span>
                  <span class="sr-only">{{ e.originLabel }}</span>
                }
              </span>
              <span class="k-block__meta block">{{ compact ? e.badge + ' · ' : '' }}{{ e.meta }}</span>
            </span>
          </span>
          <span class="k-block__tags">
            @if (e.statusTag) { <k-status-tag [status]="e.statusTag" /> }
            @if (e.payTag) { <k-status-tag [status]="e.payTag" /> }
          </span>
        </button>
      } @else {
        <button type="button" class="k-block k-block--bloqueo w-full" (click)="selectBlock.emit(e.block)">
          <span class="flex items-center gap-2"><k-icon [name]="e.kindIcon!" [size]="18" /><span class="k-block__name">Bloqueado · {{ e.kindLabel }} · {{ e.badge }}</span></span>
          <span class="k-block__meta">{{ e.reason ? e.reason + ' · ' : '' }}{{ e.meta }}</span>
        </button>
      }
    </ng-template>

    <!-- Bloque posicionado en la cuadrícula (escritorio) -->
    <ng-template #gridBlock let-item>
      @let e = item.entry;
      @if (e.kind === 'booking') {
        <div
          class="k-block absolute inset-x-1 z-10 px-1.5! py-1! shadow-sm lg:inset-x-1.5 lg:px-2.5! lg:py-[7px]!"
          [class]="'k-block--' + e.cls"
          [style.top.px]="item.top"
          [style.height.px]="item.height"
        >
          <button type="button" class="absolute inset-0 rounded-[inherit]" [attr.aria-label]="'Abrir la reserva de ' + e.title" (click)="selectBooking.emit(e.booking)"></button>
          <span class="pointer-events-none relative flex items-start justify-between gap-2">
            <span class="k-block__name min-w-0 flex-1 max-lg:text-label max-lg:leading-4! lg:whitespace-normal lg:[overflow-wrap:anywhere]" [title]="e.title">{{ e.title }}</span>
            @if (e.origin) {
              <span class="k-tag hidden shrink-0 lg:inline-flex" [class]="originClass(e.booking)" [title]="e.originLabel"><k-icon [name]="e.origin" [size]="14" /> {{ originName(e.booking) }}</span>
              <span class="sr-only">{{ e.originLabel }}</span>
            }
          </span>
          <span class="pointer-events-none relative flex items-center gap-1 lg:hidden">
            @if (e.origin) {
              <span class="k-tag h-5! px-1.5!" [class]="originClass(e.booking)"><k-icon [name]="e.origin" [size]="12" /> {{ originName(e.booking) }}</span>
            }
            @if (e.payTag === 'pendiente') {
              <span class="inline-flex shrink-0 items-center rounded-full bg-pendiente-bg p-0.5 text-pendiente-fg" title="Pago pendiente"><k-icon name="clock" [size]="14" /><span class="sr-only">Pago pendiente</span></span>
            }
          </span>
          <span class="k-block__meta pointer-events-none relative hidden lg:block">{{ e.meta }}</span>
          <span class="relative hidden items-center justify-between gap-2 lg:flex" [class]="item.compact ? 'lg:hidden' : ''">
            <span class="k-block__tags pointer-events-none">
              @if (e.statusTag) { <k-status-tag [status]="e.statusTag" /> }
              @if (e.payTag) { <span class="hidden lg:contents"><k-status-tag [status]="e.payTag" /></span> }
            </span>
          </span>
        </div>
      } @else {
        <button
          type="button"
          class="k-block k-block--bloqueo absolute inset-x-1 z-10 px-1.5! py-1! lg:inset-x-1.5 lg:px-2.5!"
          [style.top.px]="item.top"
          [style.height.px]="item.height"
          (click)="selectBlock.emit(e.block)"
        >
          <span class="flex items-center gap-1.5"><k-icon [name]="e.kindIcon!" [size]="16" /><span class="k-block__name truncate">{{ e.kindLabel }}</span></span>
          @if (e.reason) {
            <span class="k-block__meta line-clamp-2 text-ink">{{ e.reason }}</span>
          }
          <span class="k-block__meta hidden lg:block">Bloqueado · {{ e.meta }}</span>
        </button>
      }
    </ng-template>
  `
})
export class ClubTimelineViewComponent {
  readonly courts = input.required<AdminCourt[]>();
  readonly bookings = input.required<AdminBooking[]>();
  readonly blocks = input<AdminBlock[]>([]);
  readonly currentDate = input.required<string>();
  readonly businessHours = input<BusinessHoursAdminResponse[]>([]);
  readonly clubName = input('Club');
  readonly isSyncing = input(false);

  readonly dayChanged = output<number>();
  readonly dateSelected = output<string>();
  readonly todayClicked = output<void>();
  readonly openNewBookingModal = output<void>();
  readonly openBlockModal = output<void>();
  readonly slotClicked = output<{ courtId: string; hourStr: string; dateStr?: string }>();
  readonly selectBooking = output<AdminBooking>();
  readonly quickPay = output<AdminBooking>();
  readonly quickStatus = output<{ booking: AdminBooking; status: 'completed' | 'no_show' }>();
  readonly selectBlock = output<AdminBlock>();
  readonly refreshClicked = output<void>();

  readonly modes: { key: TimelineViewMode; label: string }[] = [
    { key: 'day', label: 'Día' },
    { key: 'week', label: 'Semana' },
    { key: 'list', label: 'Lista' }
  ];

  readonly viewMode = signal<TimelineViewMode>('day');
  readonly courtFilter = signal<string>('all');
  readonly searchQuery = signal('');
  readonly searchOpen = signal(false);
  readonly originFilter = signal<'all' | 'web' | 'counter'>('all');
  readonly sortMode = signal<'recent' | 'time'>('recent');
  readonly timeRangeShort = timeRangeShort;
  private readonly desktopQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(min-width: 1024px)') : null;
  readonly isDesktop = signal(this.desktopQuery?.matches ?? true);
  readonly hourPx = computed(() => (this.isDesktop() ? HOUR_PX_DESKTOP : HOUR_PX_MOBILE));
  /** Alto de la fila de encabezados de cancha (para ubicar la línea de la hora actual). */
  readonly headerPx = computed(() => (this.isDesktop() ? 56 : 40));
  readonly timeColPx = computed(() => (this.isDesktop() ? 88 : 56));
  readonly colMinPx = computed(() => (this.isDesktop() ? 220 : 104));
  readonly money = formatMoney;

  private readonly nowTick = signal(Date.now());
  private autoScrolledKey = '';

  private readonly gridScroller = viewChild<ElementRef<HTMLElement>>('gridScroller');

  constructor() {
    const mq = this.desktopQuery;
    if (mq) {
      const onChange = (e: MediaQueryListEvent) => this.isDesktop.set(e.matches);
      mq.addEventListener('change', onChange);
      inject(DestroyRef).onDestroy(() => mq.removeEventListener('change', onChange));
    }
    const timer = setInterval(() => this.nowTick.set(Date.now()), 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));

    // Al cambiar de día, deja a la vista la hora actual o la primera reserva (una sola vez por día).
    effect(() => {
      const date = this.currentDate();
      const mode = this.viewMode();
      const height = this.gridHeight();
      const bookingsLoaded = this.bookings().length;
      this.hourPx();
      untracked(() => {
        if (mode !== 'day' || !date || height <= 0) return;
        const key = `${date}|${this.isDesktop()}`;
        if (key === this.autoScrolledKey) return;
        setTimeout(() => {
          const el = this.gridScroller()?.nativeElement;
          if (!el) return;
          const firstTop = this.columns().flatMap((c) => c.items).reduce((min, i) => Math.min(min, i.top), Infinity);
          const target = this.nowTop() ?? (Number.isFinite(firstTop) ? firstTop : 0);
          if (target > 0 || bookingsLoaded > 0) this.autoScrolledKey = key;
          if (this.isDesktop()) {
            el.scrollTop = Math.max(0, target - 120);
          } else if (typeof window !== 'undefined' && target > 0) {
            const top = el.getBoundingClientRect().top + window.scrollY + this.headerPx() + target - 200;
            window.scrollTo({ top: Math.max(0, top) });
          }
        }, 200);
      });
    });
  }

  // ---------- Fechas ----------
  readonly dateTitle = computed(() => (this.currentDate() ? shortDate(this.currentDate()) : ''));
  readonly isToday = computed(() => this.currentDate() === isoToLocal(new Date(this.nowTick()).toISOString(), TZ).date);
  readonly nowText = computed(() => clockText(isoToLocal(new Date(this.nowTick()).toISOString(), TZ).time));

  private dayBounds(dateStr: string): { start: number; end: number } {
    const start = Date.parse(`${dateStr}T00:00:00${OFFSET}`);
    return { start, end: start + DAY_MS };
  }

  private weekdayOf(dateStr: string): number {
    return (parseYmd(dateStr).getDay() + 6) % 7;
  }

  readonly dayHours = computed(() => this.businessHours().find((h) => h.weekday === this.weekdayOf(this.currentDate())));
  readonly isClosedDay = computed(() => this.businessHours().length > 0 && !this.dayHours());

  // ---------- Entradas (reservas y bloqueos) ----------
  private toEntry(b: AdminBooking): Entry {
    const start = isoToLocal(b.period_start, TZ);
    const end = isoToLocal(b.period_end, TZ);
    const held = b.status === 'held';
    return {
      key: `booking-${b.id}`,
      kind: 'booking',
      courtId: b.court_id,
      startMs: Date.parse(b.period_start),
      endMs: Date.parse(b.period_end),
      startTime: start.time,
      endTime: end.time,
      cls: this.classOf(b.status) === 'confirmada' && b.payment_status === 'paid' ? 'pagada' : this.classOf(b.status),
      badge: this.courtBadge(b.court_name),
      title: b.customer_name || 'Sin nombre',
      meta: `${timeRangeShort(start.time, end.time)} · ${held ? 'esperando datos' : formatMoney(b.price_cents)}`,
      statusTag: this.statusOf(b.status),
      payTag: held || b.status === 'cancelled' ? null : b.payment_status === 'paid' ? 'pagado' : 'pendiente',
      origin: b.origin === 'public' ? 'globe' : b.origin === 'admin' ? 'user' : b.origin === 'staff' ? 'store' : null,
      originLabel: b.origin === 'public' ? 'Reservada por la web' : b.origin === 'admin' ? 'Creada por el administrador' : 'Creada en el mostrador',
      booking: b
    };
  }

  private blockEntry(b: AdminBlock): Entry {
    const start = isoToLocal(b.period_start, TZ);
    const end = isoToLocal(b.period_end, TZ);
    const court = b.court_id ? this.courts().find((c) => c.id === b.court_id) : null;
    return {
      key: `block-${b.id}`,
      kind: 'block',
      courtId: b.court_id,
      startMs: Date.parse(b.period_start),
      endMs: Date.parse(b.period_end),
      startTime: start.time,
      endTime: end.time,
      cls: 'bloqueo',
      badge: court ? this.courtBadge(court.name) : 'Todas',
      title: b.reason || this.blockKind(b.kind),
      meta: timeRangeShort(start.time, end.time),
      statusTag: null,
      payTag: null,
      origin: null,
      originLabel: '',
      kindIcon: blockKindInfo(b.kind).icon,
      kindLabel: blockKindInfo(b.kind).short,
      reason: (b.reason || '').trim(),
      block: b
    };
  }

  private classOf(status: string): BlockClass {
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

  private statusOf(status: string): KStatus {
    return this.classOf(status) === 'bloqueo' ? 'confirmada' : (this.classOf(status) as KStatus);
  }

  private blockKind(kind: string): string {
    const labels: Record<string, string> = {
      tournament: 'Torneo',
      maintenance: 'Mantenimiento',
      event: 'Evento privado',
      weather: 'Mal tiempo',
      closure: 'Cierre temporal'
    };
    return labels[kind] ?? 'Bloqueo';
  }

  courtBadge(name: string): string {
    const { title } = courtParts(name);
    const num = title.match(/\d+/)?.[0];
    return num ? `C${num}` : title.slice(0, 2).toUpperCase();
  }

  courtTitle(name: string): string {
    return courtParts(name).title;
  }

  courtDetail(court: AdminCourt): string {
    return courtParts(court.name).detail || this.sportName(court.sport);
  }

  sportName(sport: string): string {
    return sportCategoryLabel(sportCategory(sport));
  }

  private entriesBetween(start: number, end: number, includeCancelled: boolean): Entry[] {
    const filter = this.courtFilter();
    const out: Entry[] = [];
    for (const b of this.bookings()) {
      if (filter !== 'all' && b.court_id !== filter) continue;
      if (b.status === 'expired' || (!includeCancelled && b.status === 'cancelled')) continue;
      const s = Date.parse(b.period_start);
      const e = Date.parse(b.period_end);
      if (start < e && end > s) out.push(this.toEntry(b));
    }
    for (const blk of this.blocks()) {
      if (filter !== 'all' && blk.court_id && blk.court_id !== filter) continue;
      const s = Date.parse(blk.period_start);
      const e = Date.parse(blk.period_end);
      if (start < e && end > s) out.push(this.blockEntry(blk));
    }
    return out.sort((a, b) => a.startMs - b.startMs);
  }

  /** Reservas y bloqueos del día elegido, en orden de hora. */
  readonly dayEntries = computed(() => {
    const { start, end } = this.dayBounds(this.currentDate());
    return this.entriesBetween(start, end, true);
  });

  readonly searchResults = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return [];
    return this.bookings()
      .filter((b) => b.status !== 'expired')
      .filter((b) => [b.customer_name, b.code, b.customer_phone].some((v) => (v ?? '').toLowerCase().includes(q)))
      .map((b) => this.toEntry(b))
      .sort((a, b) => a.startMs - b.startMs);
  });

  dayLabel(e: Entry): string {
    return shortDate(isoToLocal(new Date(e.startMs).toISOString(), TZ).date);
  }

  timeOnly(hhmm: string): string {
    return clock(hhmm).time;
  }

  readonly summary = computed(() => {
    const { start, end } = this.dayBounds(this.currentDate());
    const list = this.entriesBetween(start, end, false);
    const live = list.filter((e) => e.booking && (e.booking.status === 'confirmed' || e.booking.status === 'completed'));
    return {
      count: live.length,
      paid: live.filter((e) => e.booking!.payment_status === 'paid').reduce((s, e) => s + e.booking!.price_cents, 0),
      pending: live.filter((e) => e.booking!.payment_status !== 'paid').reduce((s, e) => s + e.booking!.price_cents, 0),
      held: list.filter((e) => e.booking?.status === 'held').length,
      blocks: list.filter((e) => e.kind === 'block').length
    };
  });

  readonly courtOptions = computed(() =>
    this.courts()
      .filter((c) => c.is_active)
      .map((c) => ({ id: c.id, badge: this.courtBadge(c.name), sport: this.sportName(c.sport) }))
  );

  /** Posición de la línea "Ahora" en la lista cronológica (índice antes del cual se inserta). */
  readonly nowBeforeIndex = computed(() => {
    if (!this.isToday()) return -1;
    const now = this.nowTick();
    const list = this.dayEntries();
    const idx = list.findIndex((e) => e.startMs > now);
    return idx === -1 ? list.length : idx;
  });

  // ---------- Cuadrícula del día (escritorio) ----------
  readonly gridRange = computed(() => {
    const cur = this.currentDate();
    const bh = this.dayHours();
    let start = 7 * 60;
    let end = 22 * 60;
    if (bh) {
      start = Math.floor(toMinutes(bh.opens_at) / 60) * 60;
      let close = toMinutes(bh.closes_at);
      if (bh.closes_next_day || close <= toMinutes(bh.opens_at)) close = 24 * 60;
      end = Math.ceil(close / 60) * 60;
    }
    const { start: dayStart } = this.dayBounds(cur);
    for (const e of this.dayEntries()) {
      start = Math.min(start, Math.floor((e.startMs - dayStart) / 3_600_000) * 60);
      end = Math.max(end, Math.ceil((e.endMs - dayStart) / 3_600_000) * 60);
    }
    return { start: Math.max(0, start), end: Math.min(24 * 60, Math.max(end, start + 60)) };
  });

  readonly hourRows = computed(() => {
    const { start, end } = this.gridRange();
    const rows: number[] = [];
    for (let m = start; m < end; m += 60) rows.push(m / 60);
    return rows;
  });

  readonly gridHeight = computed(() => ((this.gridRange().end - this.gridRange().start) / 60) * this.hourPx());

  hourLabel(h: number): string {
    return clockText(fromMinutes(h * 60));
  }

  // ---------- Reservas del día (lista) ----------
  readonly dayBookings = computed(() =>
    this.dayEntries().filter((e) => e.kind === 'booking' && e.booking && e.booking.status !== 'cancelled' && e.booking.status !== 'expired')
  );
  readonly paidTotal = computed(() =>
    this.dayBookings().reduce((sum, e) => sum + (e.booking!.payment_status === 'paid' ? e.booking!.price_cents : 0), 0)
  );
  private isWeb(e: Entry): boolean {
    return e.booking?.origin === 'public';
  }
  readonly originOptions = computed(() => {
    const all = this.dayBookings();
    const web = all.filter((e) => this.isWeb(e)).length;
    return [
      { key: 'web' as const, label: 'Solo web', short: 'Web', icon: 'globe' as IconName, count: web },
      { key: 'counter' as const, label: 'Mostrador y admin', short: 'Local', icon: 'store' as IconName, count: all.length - web },
      { key: 'all' as const, label: 'Todas', short: 'Todas', icon: 'list' as IconName, count: all.length }
    ];
  });
  readonly listItems = computed(() => {
    const f = this.originFilter();
    const list = this.dayBookings().filter((e) => (f === 'all' ? true : f === 'web' ? this.isWeb(e) : !this.isWeb(e)));
    return [...list].sort((a, b) =>
      this.sortMode() === 'time'
        ? a.startMs - b.startMs
        : Date.parse(b.booking!.created_at || '') - Date.parse(a.booking!.created_at || '') || a.startMs - b.startMs
    );
  });

  bookingCountOf(day: WeekDay): number {
    return day.entries.filter((e) => e.kind === 'booking' && e.cls !== 'cancelada').length;
  }

  originClass(b: AdminBooking): string {
    return b.origin === 'public' ? 'bg-brand-600 text-on-brand' : 'border border-line-strong bg-surface-raised text-ink';
  }

  originName(b: AdminBooking): string {
    return b.origin === 'public' ? 'Web' : b.origin === 'admin' ? 'Admin' : 'Mostrador';
  }

  createdText(b: AdminBooking): string {
    if (!b.created_at) return '';
    const { date, time } = isoToLocal(b.created_at, TZ);
    return `${shortDate(date).toLowerCase()}, ${clockText(time)}`;
  }

  /** Hora corta para la columna angosta del celular: "4 p. m.". */
  hourShort(h: number): string {
    const suffix = h < 12 ? 'a. m.' : 'p. m.';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return h === 12 ? '12 m.' : `${h12} ${suffix}`;
  }

  /** Nombre corto para bloques angostos: "Juliana V.". */
  shortName(name: string): string {
    const [first, second] = name.trim().split(/\s+/);
    return second ? `${first} ${second[0].toUpperCase()}.` : first ?? '';
  }

  hourValue(h: number): string {
    return fromMinutes(h * 60);
  }

  readonly columns = computed<GridColumn[]>(() => {
    const filter = this.courtFilter();
    const { start: dayStart } = this.dayBounds(this.currentDate());
    const range = this.gridRange();
    const entries = this.dayEntries().filter((e) => !(e.booking?.status === 'cancelled'));
    return this.courts()
      .filter((c) => c.is_active && (filter === 'all' || c.id === filter))
      .map((court) => {
        const items: GridItem[] = [];
        for (const entry of entries) {
          if (entry.courtId && entry.courtId !== court.id) continue;
          const s = Math.max(range.start, (entry.startMs - dayStart) / 60_000);
          const e = Math.min(range.end, (entry.endMs - dayStart) / 60_000);
          if (e <= s) continue;
          const px = this.hourPx();
          const top = ((s - range.start) / 60) * px;
          const height = Math.max(36, ((e - s) / 60) * px - 2);
          items.push({ entry, top, height, compact: height < 50 });
        }
        return { court, items };
      });
  });

  /** Posición de la línea de la hora actual dentro de la cuadrícula (null si no aplica). */
  readonly nowTop = computed(() => {
    if (!this.isToday()) return null;
    const { start, end } = this.gridRange();
    const now = toMinutes(isoToLocal(new Date(this.nowTick()).toISOString(), TZ).time);
    return now < start || now > end ? null : ((now - start) / 60) * this.hourPx();
  });

  // ---------- Semana ----------
  readonly weekDays = computed<WeekDay[]>(() => {
    const cur = parseYmd(this.currentDate() || '2000-01-01');
    const diff = cur.getDay() === 0 ? -6 : 1 - cur.getDay();
    const names = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
    const today = isoToLocal(new Date(this.nowTick()).toISOString(), TZ).date;
    const days: WeekDay[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + diff + i);
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const { start, end } = this.dayBounds(dateStr);
      days.push({
        dateStr,
        label: names[i],
        number: d.getDate(),
        isToday: dateStr === today,
        isSelected: dateStr === this.currentDate(),
        entries: this.entriesBetween(start, end, false)
      });
    }
    return days;
  });
}
