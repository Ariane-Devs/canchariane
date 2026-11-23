import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output,
  computed,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  AdminBlock,
  AdminBooking,
  AdminCourt,
  BusinessHoursAdminResponse
} from '../../services/club-admin.service';

interface TimelineRow {
  hourStr: string;
  hourNum: number;
}

export type TimelineViewMode = 'day' | 'week' | 'list';

export interface WeekDayItem {
  dateStr: string;
  dayName: string;
  dayNumber: number;
  monthName: string;
  isToday: boolean;
  isSelected: boolean;
  bookingCount: number;
  hasBlocks: boolean;
}

@Component({
  selector: 'app-club-timeline-view',
  standalone: true,
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4 pb-20 sm:pb-0">
      <!-- 1. TOP CONTROL BAR (TITLE, DATE, FAST ACTIONS) -->
      <div class="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200/90 shadow-xs space-y-4">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <!-- Title & Badges -->
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <h2 class="font-serif italic text-xl sm:text-2xl text-slate-900">Agenda & Calendario</h2>
              <span class="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#0056FB] border border-blue-200 text-[10px] font-mono tracking-wider uppercase font-semibold">
                Turnos en Vivo
              </span>
              @if (currentDayOperatingHours(); as oph) {
                <span class="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-mono font-medium">
                  {{ formatHourAmPm(parseHour(oph.opens_at)) }} – {{ oph.closes_next_day && parseHour(oph.closes_at) === 0 ? '12:00 am (medianoche)' : formatHourAmPm(parseHour(oph.closes_at)) }}
                </span>
              } @else if (isCurrentDayClosed()) {
                <span class="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-mono font-medium">
                  Cerrado hoy
                </span>
              }
            </div>
            <p class="text-xs text-slate-500 font-sans mt-0.5">
              Visualiza disponibilidad, agenda turnos y bloquea canchas estilo Google Calendar.
            </p>
          </div>

          <!-- Date Navigation Bar -->
          <div class="flex items-center gap-2 w-full lg:w-auto">
            <div class="flex items-center gap-1 bg-slate-50 p-1 sm:p-1.5 rounded-2xl border border-slate-200 text-xs font-mono shadow-xs w-full lg:w-auto justify-between">
              <!-- Anterior -->
              <button
                type="button"
                (click)="dayChanged.emit(-1)"
                class="w-8 h-8 flex items-center justify-center hover:bg-slate-200/80 active:scale-95 rounded-xl text-slate-700 transition-all font-bold shrink-0"
                title="Día anterior"
              >
                ◀
              </button>

              <!-- Calendario Datepicker Interactivo -->
              <label
                class="relative flex-1 lg:flex-initial flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-[#0056FB] cursor-pointer transition-colors shadow-2xs group"
                title="Toca para elegir cualquier fecha en el calendario"
              >
                <span class="text-sm group-hover:scale-110 transition-transform">📅</span>
                <span class="text-xs font-semibold text-slate-900 tracking-wide capitalize select-none truncate">
                  {{ formattedDateDisplay }}
                </span>
                <input
                  type="date"
                  [value]="currentDate"
                  (change)="onDateInputChange($event)"
                  class="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  title="Seleccionar fecha"
                />
              </label>

              <!-- Siguiente -->
              <button
                type="button"
                (click)="dayChanged.emit(1)"
                class="w-8 h-8 flex items-center justify-center hover:bg-slate-200/80 active:scale-95 rounded-xl text-slate-700 transition-all font-bold shrink-0"
                title="Día siguiente"
              >
                ▶
              </button>

              <!-- Botón Hoy -->
              <button
                type="button"
                (click)="todayClicked.emit()"
                class="px-2.5 py-1.5 hover:bg-blue-50 text-slate-700 hover:text-[#0056FB] rounded-xl text-[11px] font-semibold tracking-wider uppercase transition-colors shrink-0"
                title="Ir al día de hoy"
              >
                Hoy
              </button>

              <!-- Botón Refrescar / En Vivo -->
              <button
                type="button"
                (click)="refreshClicked.emit()"
                [disabled]="isSyncing"
                class="px-2 py-1.5 hover:bg-emerald-50 text-emerald-700 rounded-xl text-[11px] font-semibold tracking-wider uppercase transition-colors shrink-0 flex items-center gap-1 active:scale-95"
                title="Sincronización en vivo automática. Clic para refrescar ya."
              >
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-500" [ngClass]="isSyncing ? 'animate-ping' : ''"></span>
                <span [class.animate-spin]="isSyncing">🔄</span>
              </button>
            </div>

            <!-- Botones de Acción (Desktop/Tablet) -->
            <div class="hidden sm:flex items-center gap-2">
              <button
                type="button"
                (click)="openShareModal.emit()"
                class="px-3 py-2 rounded-xl border border-blue-200 bg-blue-50/80 hover:bg-blue-100 text-[#0056FB] font-medium text-xs tracking-wider uppercase font-mono transition-all shadow-xs flex items-center gap-1.5 active:scale-95"
                title="Compartir enlace público del portal"
              >
                <span>🔗 Compartir</span>
              </button>

              <button
                type="button"
                (click)="openNewBlockModal.emit({})"
                class="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs tracking-wider uppercase font-mono transition-all shadow-xs flex items-center gap-1.5 active:scale-95"
                title="Bloquear por torneo o reparación"
              >
                <span>🔒 Bloquear</span>
              </button>

              <button
                type="button"
                (click)="openNewBookingModal.emit()"
                class="px-4 py-2 rounded-xl bg-[#0056FB] hover:bg-[#0048d6] text-white font-medium text-xs tracking-wider uppercase font-mono transition-all shadow-md flex items-center gap-1.5 active:scale-95"
              >
                <span>+ Nueva Reserva</span>
              </button>
            </div>
          </div>
        </div>

        <!-- 2. GOOGLE CALENDAR WEEK DAYS RIBBON (7 DÍAS INTERACTIVOS) -->
        <div class="p-2 sm:p-3 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-2">
          <div class="flex items-center justify-between px-1 text-[11px] font-mono text-slate-500">
            <span class="font-semibold uppercase tracking-wider flex items-center gap-1.5 text-[10px] sm:text-[11px]">
              <span>🗓️</span>
              <span class="truncate max-w-[140px] sm:max-w-none">{{ weekRangeDisplay }}</span>
            </span>

            <div class="flex items-center gap-1 sm:gap-1.5 shrink-0">
              <button
                type="button"
                (click)="dayChanged.emit(-7)"
                class="px-2 sm:px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 transition-colors shadow-2xs font-semibold text-[9px] sm:text-[10px] uppercase"
                title="Retroceder 1 semana"
              >
                ◀ Sem.
              </button>
              <button
                type="button"
                (click)="dayChanged.emit(7)"
                class="px-2 sm:px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 transition-colors shadow-2xs font-semibold text-[9px] sm:text-[10px] uppercase"
                title="Avanzar 1 semana"
              >
                Sem. ▶
              </button>
            </div>
          </div>

          <!-- 7 Day Pills Ribbon -->
          <div class="grid grid-cols-7 gap-1 sm:gap-2">
            @for (day of weekDays(); track day.dateStr) {
              <button
                type="button"
                (click)="dateSelected.emit(day.dateStr)"
                [ngClass]="day.isSelected
                  ? 'bg-blue-600 text-white shadow-md ring-2 ring-blue-400/40 border-blue-600'
                  : (day.isToday ? 'bg-white text-slate-900 border-blue-400 font-bold' : 'bg-white text-slate-700 border-slate-200')"
                class="py-1.5 sm:py-2 px-0.5 sm:px-2 rounded-xl sm:rounded-2xl border transition-all text-center flex flex-col items-center justify-center gap-0.5 relative group hover:border-blue-600 cursor-pointer"
              >
                <!-- Day Name (Lun, Mar, Mié...) -->
                <span
                  class="text-[9px] sm:text-xs font-mono uppercase tracking-wider font-semibold"
                  [ngClass]="day.isSelected ? 'text-white' : (day.isToday ? 'text-blue-600' : 'text-slate-500')"
                >
                  {{ day.dayName }}
                </span>

                <!-- Day Number -->
                <span
                  class="text-xs sm:text-lg font-bold font-sans tracking-tight"
                  [ngClass]="day.isSelected ? 'text-white' : 'text-slate-900'"
                >
                  {{ day.dayNumber }}
                </span>

                <!-- Indicators -->
                <div class="flex items-center gap-1 h-1.5 sm:h-2">
                  @if (day.isToday) {
                    <span
                      class="text-[7px] sm:text-[8px] font-mono uppercase px-1 py-0.1 rounded font-bold"
                      [ngClass]="day.isSelected ? 'bg-white/20 text-white' : 'bg-blue-100 text-blue-600'"
                    >
                      Hoy
                    </span>
                  } @else if (day.bookingCount > 0) {
                    <span
                      class="w-1.5 h-1.5 rounded-full"
                      [ngClass]="day.isSelected ? 'bg-white' : 'bg-emerald-500'"
                      title="{{ day.bookingCount }} reserva(s)"
                    ></span>
                  }
                </div>
              </button>
            }
          </div>
        </div>

        <!-- 3. VIEW MODE SELECTOR & COURT FILTER TABS -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
          <!-- Calendar View Modes: Día | Semana | Agenda -->
          <div class="flex items-center gap-1 p-1 bg-slate-100/90 rounded-2xl w-full sm:w-fit border border-slate-200/80 text-xs font-mono justify-between sm:justify-start">
            <button
              type="button"
              (click)="viewMode.set('day')"
              [ngClass]="viewMode() === 'day' ? 'bg-white text-blue-600 shadow-xs font-bold' : 'text-slate-600'"
              class="flex-1 sm:flex-initial px-2.5 sm:px-3 py-1.5 rounded-xl transition-all flex items-center justify-center gap-1 sm:gap-1.5 text-xs"
            >
              <span>📅</span>
              <span>Día</span>
            </button>

            <button
              type="button"
              (click)="viewMode.set('week')"
              [ngClass]="viewMode() === 'week' ? 'bg-white text-blue-600 shadow-xs font-bold' : 'text-slate-600'"
              class="flex-1 sm:flex-initial px-2.5 sm:px-3 py-1.5 rounded-xl transition-all flex items-center justify-center gap-1 sm:gap-1.5 text-xs"
            >
              <span>📆</span>
              <span>Semana</span>
            </button>

            <button
              type="button"
              (click)="viewMode.set('list')"
              [ngClass]="viewMode() === 'list' ? 'bg-white text-blue-600 shadow-xs font-bold' : 'text-slate-600'"
              class="flex-1 sm:flex-initial px-2.5 sm:px-3 py-1.5 rounded-xl transition-all flex items-center justify-center gap-1 sm:gap-1.5 text-xs"
            >
              <span>📋</span>
              <span>Agenda</span>
              @if (dayBookingsCount > 0) {
                <span class="px-1.5 py-0.2 rounded-full text-[10px] bg-blue-100 text-[#0056FB] font-bold">
                  {{ dayBookingsCount }}
                </span>
              }
            </button>
          </div>

          <!-- Court Filter Pills with smooth mobile touch scrolling -->
          <div class="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 text-xs font-mono scrollbar-none snap-x">
            <button
              type="button"
              (click)="selectedCourtFilter.set('all')"
              [ngClass]="selectedCourtFilter() === 'all' ? 'bg-blue-600 text-white' : 'bg-slate-50 text-slate-600'"
              class="px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 transition-all shrink-0 hover:bg-slate-100 font-medium text-xs snap-start"
            >
              Todas ({{ courts.length }})
            </button>

            @for (c of courts; track c.id) {
              <button
                type="button"
                (click)="selectedCourtFilter.set(c.id)"
                [ngClass]="selectedCourtFilter() === c.id ? 'bg-blue-600 text-white' : 'bg-slate-50 text-slate-600'"
                class="px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 transition-all shrink-0 hover:bg-slate-100 font-medium text-xs truncate max-w-[140px] snap-start"
              >
                {{ c.name }}
              </button>
            }
          </div>
        </div>
      </div>

      <!-- ACTIVE BLOCKS BANNER -->
      @if (todayBlocksCount > 0) {
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 px-5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs font-mono shadow-xs">
          <div class="flex items-center gap-2.5">
            <span class="text-lg">⚠️</span>
            <div>
              <span class="font-bold">{{ todayBlocksCount }} bloqueo(s) activo(s) para hoy</span>
              <span class="text-amber-800 font-sans block sm:inline sm:ml-1">
                (Torneo, Reparaciones o Eventos). Estos horarios están bloqueados para reservas públicas.
              </span>
            </div>
          </div>
          <button
            type="button"
            (click)="openNewBlockModal.emit({})"
            class="text-[11px] font-semibold text-amber-900 hover:text-amber-700 underline uppercase tracking-wider font-mono shrink-0"
          >
            + Añadir Bloqueo
          </button>
        </div>
      }

      <!-- ============================================================ -->
      <!-- VIEW 1: VISTA DÍA (PARRILLA MULTI-CANCHAS ESTILO CALENDARIO) -->
      <!-- ============================================================ -->
      @if (viewMode() === 'day') {
        <div class="rounded-3xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div class="sm:hidden px-4 py-2 bg-slate-50 border-b border-slate-200 text-[11px] font-mono text-slate-500 flex items-center justify-between">
            <span>👉 Desliza para ver más canchas</span>
            <span class="text-[#0056FB] font-bold">Hora Fija 📌</span>
          </div>

          <div class="overflow-x-auto relative">
            <div [style.min-width]="dayGridMinWidth">
              <!-- Header Row (Courts) -->
              <div
                class="grid border-b border-slate-200 bg-slate-50 text-xs font-mono font-medium text-slate-700 sticky top-0 z-10"
                [style.grid-template-columns]="dayGridColumnsStyle"
              >
                <div class="p-3.5 text-center border-r border-slate-200 text-slate-500 text-[10px] tracking-[0.2em] uppercase font-mono sticky left-0 bg-slate-100 z-20 shadow-xs">
                  HORA
                </div>

                @for (court of displayedCourts(); track court.id) {
                  <div class="p-3.5 text-center border-r border-slate-200 last:border-r-0 flex items-center justify-center gap-2">
                    <span class="w-2 h-2 rounded-full bg-[#0056FB]"></span>
                    <span class="font-sans font-bold text-slate-900 tracking-wide text-xs sm:text-sm truncate">
                      {{ court.name }}
                    </span>
                    <span class="text-slate-400 font-normal text-[10px] uppercase font-mono tracking-wider hidden sm:inline">
                      ({{ court.sport }})
                    </span>
                  </div>
                }
              </div>

              <!-- Hour Rows -->
              @for (row of timelineRows(); track row.hourStr) {
                <div
                  class="grid border-b border-slate-100 hover:bg-slate-50/50 transition-colors relative"
                  [style.grid-template-columns]="dayGridColumnsStyle"
                >
                  <!-- Sticky Hour Label -->
                  <div class="p-2 sm:p-3 border-r border-slate-200 text-xs font-mono font-semibold text-slate-600 flex items-center justify-center sticky left-0 bg-white z-20 shadow-xs select-none">
                    {{ formatHourAmPm(row.hourNum) }}
                  </div>

                  <!-- Cells per Court -->
                  @for (court of displayedCourts(); track court.id) {
                    @let block = getBlockForCell(currentDate, court.id, row.hourNum);
                    @let booking = getBookingForCell(currentDate, court.id, row.hourNum);
                    <div class="p-1 sm:p-1.5 border-r border-slate-100 last:border-r-0 min-h-[74px] sm:min-h-[82px] flex items-center justify-center transition-colors relative">
                      <!-- BLOCKED EVENT -->
                      @if (block) {
                        <div
                          (click)="selectBlock.emit(block)"
                          class="w-full h-full p-2 rounded-xl text-left cursor-pointer transition-all duration-200 border-l-4 flex flex-col justify-between shadow-xs group"
                          [ngClass]="getBlockBadgeClass(block.kind)"
                          title="Horario Bloqueado - Clic para ver o desbloquear"
                        >
                          <div class="flex items-center justify-between gap-1">
                            <span class="font-mono text-[10px] font-bold uppercase truncate flex items-center gap-1">
                              <span>{{ getBlockIcon(block.kind) }}</span>
                              <span class="truncate">{{ block.reason || getBlockKindLabel(block.kind) }}</span>
                            </span>
                            <span class="text-[9px] font-mono px-1 py-0.2 rounded bg-white/90 border border-current font-semibold uppercase">
                              {{ getBlockKindLabel(block.kind) }}
                            </span>
                          </div>
                          <div class="flex items-center justify-between text-[10px] font-mono mt-1">
                            <span class="text-[9px] opacity-80">{{ formatBlockTime(block) }}</span>
                            <span class="text-[9px] font-semibold underline group-hover:scale-105 transition-transform">
                              Desbloquear
                            </span>
                          </div>
                        </div>
                      } @else if (booking) {
                        <!-- CUSTOMER BOOKING EVENT (GOOGLE CALENDAR CARD STYLE) -->
                        <div
                          (click)="selectBooking.emit(booking)"
                          class="w-full h-full p-2 sm:p-2.5 rounded-xl text-left cursor-pointer transition-all duration-200 border border-l-4 flex flex-col justify-between shadow-2xs hover:shadow-md hover:scale-[1.01]"
                          [ngClass]="getBookingBadgeClass(booking.status)"
                        >
                          <div class="flex items-center justify-between gap-1">
                            <span class="font-mono text-[11px] font-bold uppercase truncate text-slate-900 flex items-center gap-1 min-w-0">
                              <span class="text-[11px] shrink-0" [title]="booking.origin === 'public' ? 'Web' : (booking.origin === 'admin' ? 'Admin' : 'Mostrador')">
                                {{ booking.origin === 'public' ? '🌐' : (booking.origin === 'admin' ? '🏢' : '📋') }}
                              </span>
                              <span class="truncate">{{ booking.customer_name }}</span>
                            </span>
                            <div class="flex items-center gap-1 shrink-0">
                              @if (booking.origin === 'public') {
                                <span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-semibold" title="Creada por cliente en Portal Web">
                                  Web
                                </span>
                              } @else if (booking.origin === 'admin') {
                                <span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200 font-semibold" title="Creada por Administrador">
                                  Admin
                                </span>
                              } @else {
                                <span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold" title="Creada en Mostrador / Recepción">
                                  Mostrador
                                </span>
                              }
                              <span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white/90 border border-current font-semibold uppercase">
                                {{ getBookingStatusLabel(booking.status) }}
                              </span>
                            </div>
                          </div>
                          <div class="flex items-center justify-between text-[10px] font-mono text-slate-500 mt-1">
                            <div class="flex items-center gap-1.5">
                              <span>Cod: {{ booking.code }}</span>
                              <span
                                class="text-[9px] font-mono uppercase px-1.5 py-0.2 rounded font-semibold border"
                                [ngClass]="booking.payment_status === 'paid' ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-amber-100 text-amber-800 border-amber-300'"
                              >
                                {{ booking.payment_status === 'paid' ? '✓ Pagado' : '⏳ Pendiente' }}
                              </span>
                            </div>
                            <span class="font-bold text-slate-800">
                              {{ (booking.price_cents / 100).toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }) }}
                            </span>
                          </div>
                        </div>
                      } @else {
                        <!-- FREE SLOT -->
                        <button
                          type="button"
                          (click)="slotClicked.emit({ courtId: court.id, hourStr: row.hourStr, dateStr: currentDate })"
                          class="w-full h-full rounded-xl border border-dashed border-slate-200/90 hover:border-[#0056FB] hover:bg-blue-50/50 active:bg-blue-100 flex items-center justify-center transition-all group"
                          title="Crear reserva en este horario"
                        >
                          <span class="text-[11px] font-mono text-slate-400 group-hover:text-[#0056FB] transition-colors uppercase tracking-wider font-medium">
                            + Libre
                          </span>
                        </button>
                      }
                    </div>
                  }
                </div>
              }
            </div>
          </div>
        </div>
      }

      <!-- ============================================================ -->
      <!-- ============================================================ -->
      <!-- VIEW 2: VISTA SEMANA (7 DÍAS EN COLUMNAS ESTILO CALENDAR)   -->
      <!-- ============================================================ -->
      @if (viewMode() === 'week') {
        <div class="space-y-6">
          <!-- Week Court Switcher Bar -->
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
            <div class="flex items-center gap-2 overflow-x-auto scrollbar-none py-0.5">
              <span class="text-xs font-mono font-semibold text-slate-500 shrink-0">Canchas en Semana:</span>
              <button
                type="button"
                (click)="selectedCourtFilter.set('all')"
                [ngClass]="selectedCourtFilter() === 'all' ? 'bg-[#0056FB] text-white shadow-xs font-bold' : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'"
                class="px-3 py-1.5 rounded-xl text-xs font-mono transition-all shrink-0 flex items-center gap-1.5"
              >
                <span>🎾</span>
                <span>Ver Todas ({{ courts.length }})</span>
              </button>
              @for (c of courts; track c.id) {
                <button
                  type="button"
                  (click)="selectedCourtFilter.set(c.id)"
                  [ngClass]="selectedCourtFilter() === c.id ? 'bg-[#0056FB] text-white shadow-xs font-bold' : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'"
                  class="px-3 py-1.5 rounded-xl text-xs font-mono transition-all shrink-0 flex items-center gap-1.5"
                >
                  <span>{{ getSportIcon(c.sport) }}</span>
                  <span>{{ c.name }}</span>
                </button>
              }
            </div>
            <div class="hidden sm:flex items-center gap-2 text-xs font-mono text-slate-500 shrink-0">
              <span>Semana: <strong class="text-slate-800">{{ weekRangeDisplay }}</strong></span>
            </div>
          </div>

          @if (courts.length === 0) {
            <div class="p-12 text-center bg-white rounded-3xl border border-slate-200 text-slate-500 font-mono text-xs">
              No hay canchas configuradas en este club.
            </div>
          } @else {
            @for (weekCourt of (selectedCourtFilter() === 'all' ? courts : displayedCourts()); track weekCourt.id) {
              <div class="rounded-3xl border border-slate-200 bg-white shadow-xs overflow-hidden">
                <div class="px-4 py-3 bg-gradient-to-r from-slate-50 to-blue-50/30 border-b border-slate-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div class="flex items-center gap-2.5">
                    <span class="w-3 h-3 rounded-full bg-[#0056FB] shrink-0"></span>
                    <span class="font-bold text-slate-900 text-sm font-sans">{{ weekCourt.name }}</span>
                    <span class="text-[11px] px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-700 font-mono font-medium">
                      {{ getSportIcon(weekCourt.sport) }} {{ weekCourt.sport }}
                    </span>
                  </div>
                  <div class="flex items-center gap-3 text-[11px] font-mono text-slate-500">
                    <span class="hidden md:inline">Haz clic en <strong>+</strong> para agendar directamente en {{ weekCourt.name }}</span>
                    @if (selectedCourtFilter() === 'all') {
                      <button
                        type="button"
                        (click)="selectedCourtFilter.set(weekCourt.id)"
                        class="text-[#0056FB] hover:underline font-semibold"
                      >
                        Enfocar sólo esta cancha ↗
                      </button>
                    }
                  </div>
                </div>

                <div class="overflow-x-auto relative">
                  <div class="min-w-[840px]">
                    <!-- Week Columns Header -->
                    <div
                      class="grid border-b border-slate-200 bg-slate-50 text-xs font-mono font-medium text-slate-700 sticky top-0 z-10"
                      style="grid-template-columns: 75px repeat(7, minmax(110px, 1fr))"
                    >
                      <div class="p-3 text-center border-r border-slate-200 text-slate-500 text-[10px] tracking-[0.2em] uppercase font-mono sticky left-0 bg-slate-100 z-20 shadow-xs">
                        HORA
                      </div>

                      @for (day of weekDays(); track day.dateStr) {
                        <div
                          (click)="dateSelected.emit(day.dateStr)"
                          class="p-3 text-center border-r border-slate-200 last:border-r-0 cursor-pointer hover:bg-slate-100/80 transition-colors"
                          [ngClass]="day.isSelected ? 'bg-blue-50/70' : ''"
                        >
                          <div class="text-[10px] font-bold uppercase font-mono" [ngClass]="(day.isSelected || day.isToday) ? 'text-blue-600 font-bold' : 'text-slate-600'">
                            {{ day.dayName }}
                          </div>
                          <div class="text-sm font-bold font-sans" [ngClass]="(day.isSelected || day.isToday) ? 'text-blue-600 font-bold' : 'text-slate-900'">
                            {{ day.dayNumber }}
                          </div>
                        </div>
                      }
                    </div>

                    <!-- Week Hour Rows for weekCourt -->
                    @for (row of timelineRows(); track row.hourStr) {
                      <div
                        class="grid border-b border-slate-100 hover:bg-slate-50/50 transition-colors"
                        style="grid-template-columns: 75px repeat(7, minmax(110px, 1fr))"
                      >
                        <div class="p-2 border-r border-slate-200 text-xs font-mono font-semibold text-slate-600 flex items-center justify-center sticky left-0 bg-white z-20 shadow-xs select-none">
                          {{ formatHourAmPm(row.hourNum) }}
                        </div>

                        @for (day of weekDays(); track day.dateStr) {
                          @let block = getBlockForCell(day.dateStr, weekCourt.id, row.hourNum);
                          @let booking = getBookingForCell(day.dateStr, weekCourt.id, row.hourNum);
                          <div class="p-1 border-r border-slate-100 last:border-r-0 min-h-[64px] flex items-center justify-center transition-colors relative">
                            @if (block) {
                              <div
                                (click)="selectBlock.emit(block)"
                                class="w-full h-full p-1.5 rounded-lg text-left cursor-pointer border-l-2 text-[10px] font-mono flex flex-col justify-between truncate"
                                [ngClass]="getBlockBadgeClass(block.kind)"
                              >
                                <span class="font-bold truncate">{{ block.reason || getBlockKindLabel(block.kind) }}</span>
                                <span class="text-[9px] opacity-75">Bloqueado</span>
                              </div>
                            } @else if (booking) {
                              <div
                                (click)="selectBooking.emit(booking)"
                                class="w-full h-full p-1.5 rounded-lg text-left cursor-pointer border-l-2 text-[10px] font-mono flex flex-col justify-between truncate"
                                [ngClass]="getBookingBadgeClass(booking.status)"
                              >
                                <div class="flex items-center justify-between gap-0.5 truncate">
                                  <span class="font-bold truncate text-slate-900">{{ booking.customer_name }}</span>
                                  <span class="text-[9px]" [title]="booking.origin === 'public' ? 'Web Pública' : (booking.origin === 'admin' ? 'Admin' : 'Mostrador')">
                                    {{ booking.origin === 'public' ? '🌐' : (booking.origin === 'admin' ? '🏢' : '📋') }}
                                  </span>
                                </div>
                                <div class="flex items-center justify-between text-[9px] font-mono mt-0.5">
                                  <span class="text-slate-600">Cod: {{ booking.code }}</span>
                                  <span
                                    class="text-[8px] font-mono uppercase px-1 rounded font-semibold border"
                                    [ngClass]="booking.payment_status === 'paid' ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-amber-100 text-amber-800 border-amber-300'"
                                  >
                                    {{ booking.payment_status === 'paid' ? 'Pagado' : 'Pend.' }}
                                  </span>
                                </div>
                              </div>
                            } @else {
                              <button
                                type="button"
                                (click)="slotClicked.emit({ courtId: weekCourt.id, hourStr: row.hourStr, dateStr: day.dateStr })"
                                class="w-full h-full rounded-lg border border-dashed border-slate-200/80 hover:border-[#0056FB] hover:bg-blue-50/50 flex items-center justify-center transition-all group"
                                title="Reservar en {{ weekCourt.name }} el {{ day.dayName }} {{ day.dayNumber }} a las {{ row.hourStr }}"
                              >
                                <span class="text-[10px] font-mono text-slate-300 group-hover:text-[#0056FB]">
                                  +
                                </span>
                              </button>
                            }
                          </div>
                        }
                      </div>
                    }
                  </div>
                </div>
              </div>
            }
          }
        </div>
      }

      <!-- ============================================================ -->
      <!-- VIEW 3: VISTA AGENDA / LISTA (CRONOLÓGICO FEED)              -->
      <!-- ============================================================ -->
      @if (viewMode() === 'list') {
        <div class="space-y-4">
          <div class="flex items-center justify-between text-xs font-mono px-1">
            <span class="text-slate-500 font-medium">Turnos de {{ formattedDateDisplay }}</span>
            <span class="text-slate-400">{{ chronologicalEntries().length }} turno(s) agendado(s)</span>
          </div>

          @if (chronologicalEntries().length === 0) {
            <div class="p-10 rounded-3xl bg-white border border-slate-200 text-center space-y-3 shadow-xs">
              <span class="text-4xl block">🏖️</span>
              <h3 class="font-serif italic text-lg text-slate-800">No hay reservas ni bloqueos para este día</h3>
              <p class="text-xs text-slate-500 font-sans max-w-sm mx-auto">
                Todas las canchas están disponibles. Puedes crear una reserva manual o usar la parrilla para seleccionar un horario.
              </p>
              <div class="pt-2">
                <button
                  type="button"
                  (click)="openNewBookingModal.emit()"
                  class="px-4 py-2.5 rounded-xl bg-[#0056FB] text-white font-mono text-xs font-medium uppercase tracking-wider shadow-sm hover:bg-[#0048d6] transition-all"
                >
                  + Crear Primera Reserva
                </button>
              </div>
            </div>
          } @else {
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              @for (item of chronologicalEntries(); track item.uniqueKey) {
                @if (item.type === 'booking') {
                  @let b = item.booking!;
                  <div
                    (click)="selectBooking.emit(b)"
                    class="p-4 rounded-2xl bg-white border border-slate-200 hover:border-[#0056FB] hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-3 group border-l-4 border-l-[#0056FB]"
                  >
                    <div class="flex items-start justify-between gap-2">
                      <div class="flex items-center gap-2">
                        <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0"></span>
                        <div>
                          <span class="font-mono text-xs font-bold text-slate-900 block">
                            {{ formatItemTime(b.period_start, b.period_end) }}
                          </span>
                          <span class="text-[11px] font-sans font-medium text-slate-500">
                            {{ b.court_name }}
                          </span>
                        </div>
                      </div>

                      <div class="flex items-center gap-1.5 shrink-0">
                        @if (b.origin === 'public') {
                          <span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-semibold" title="Creada por cliente en Portal Web">
                            🌐 Web
                          </span>
                        } @else if (b.origin === 'admin') {
                          <span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200 font-semibold" title="Creada por Administrador">
                            🏢 Admin
                          </span>
                        } @else {
                          <span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold" title="Creada en Mostrador / Recepción">
                            📋 Mostrador
                          </span>
                        }
                        <span
                          class="text-[10px] font-mono px-2 py-0.5 rounded-full border uppercase font-bold"
                          [ngClass]="getBookingBadgeClass(b.status)"
                        >
                          {{ getBookingStatusLabel(b.status) }}
                        </span>
                      </div>
                    </div>

                    <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                      <div class="truncate">
                        <span class="font-semibold text-slate-900 truncate block">{{ b.customer_name }}</span>
                        <span class="text-[11px] text-slate-400 font-mono">{{ b.customer_phone || 'Sin teléfono' }}</span>
                      </div>

                      @if (b.customer_phone) {
                        <div class="flex items-center gap-1.5 shrink-0" (click)="$event.stopPropagation()">
                          <a
                            [href]="'https://wa.me/' + cleanPhoneForWhatsApp(b.customer_phone)"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="w-7 h-7 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 flex items-center justify-center text-xs font-bold transition-colors"
                            title="Abrir WhatsApp"
                          >
                            💬
                          </a>
                          <a
                            [href]="'tel:' + b.customer_phone"
                            class="w-7 h-7 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#0056FB] flex items-center justify-center text-xs font-bold transition-colors"
                            title="Llamar al cliente"
                          >
                            📞
                          </a>
                        </div>
                      }
                    </div>

                    <div class="flex items-center justify-between text-[11px] font-mono text-slate-500 pt-1">
                      <div class="flex items-center gap-1.5">
                        <span>Cod: {{ b.code }}</span>
                        <span
                          class="text-[9px] font-mono uppercase px-1.5 py-0.2 rounded font-semibold border"
                          [ngClass]="b.payment_status === 'paid' ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-amber-100 text-amber-800 border-amber-300'"
                        >
                          {{ b.payment_status === 'paid' ? '✓ Pagado' : '⏳ Pendiente' }}
                        </span>
                      </div>
                      <span class="font-bold text-slate-800 text-xs">
                        {{ (b.price_cents / 100).toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }) }}
                      </span>
                    </div>
                  </div>
                } @else {
                  @let blk = item.block!;
                  <div
                    (click)="selectBlock.emit(blk)"
                    class="p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-3 shadow-xs group border-l-4"
                    [ngClass]="getBlockBadgeClass(blk.kind)"
                  >
                    <div class="flex items-start justify-between gap-2">
                      <div class="flex items-center gap-2">
                        <span class="text-base">{{ getBlockIcon(blk.kind) }}</span>
                        <div>
                          <span class="font-mono text-xs font-bold block">
                            {{ formatItemTime(blk.period_start, blk.period_end) }}
                          </span>
                          <span class="text-[11px] font-medium opacity-80">
                            {{ getCourtNameById(blk.court_id) }}
                          </span>
                        </div>
                      </div>

                      <span class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/90 border border-current font-bold uppercase">
                        {{ getBlockKindLabel(blk.kind) }}
                      </span>
                    </div>

                    <div class="text-xs pt-1 border-t border-current/10">
                      <span class="font-medium opacity-90 truncate block">
                        {{ blk.reason || 'Sin motivo especificado' }}
                      </span>
                    </div>

                    <div class="flex items-center justify-between text-[10px] font-mono opacity-80 pt-1">
                      <span>Bloqueo Interno</span>
                      <span class="font-bold underline group-hover:scale-105 transition-transform">
                        Gestionar / Desbloquear ↗
                      </span>
                    </div>
                  </div>
                }
              }
            </div>
          }
        </div>
      }

      <!-- SECCIÓN: REGISTRO DE RESERVAS DEL DÍA (FEED ORDENADO Y FILTRADO) -->
      <div class="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200/90 shadow-xs space-y-4">
        <!-- Encabezado con Título, Fecha y Control de Días -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-base sm:text-lg">📋</span>
            <h3 class="font-bold text-slate-900 text-sm sm:text-base font-sans">Reservas del Día</h3>
            <span class="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#0056FB] border border-blue-200 text-[10px] font-mono font-semibold">
              {{ dayAllBookings().length }} en total
            </span>
            <span class="text-xs font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200" title="Recaudo efectivamente pagado">
              Pagado: {{ (dayPaidRevenueCents / 100).toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }) }}
            </span>
            @if (dayPendingRevenueCents > 0) {
              <span class="text-xs font-mono font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200" title="Pendiente de pago">
                Pendiente: {{ (dayPendingRevenueCents / 100).toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }) }}
              </span>
            }
          </div>

          <!-- Selector / Navegador de Fecha Rápido -->
          <div class="flex items-center gap-1.5 self-start sm:self-auto bg-slate-50 p-1 rounded-xl border border-slate-200 text-xs font-mono">
            <button
              type="button"
              (click)="dayChanged.emit(-1)"
              class="w-7 h-7 flex items-center justify-center hover:bg-slate-200/80 active:scale-95 rounded-lg text-slate-700 transition-all font-bold shrink-0 cursor-pointer"
              title="Día anterior"
            >
              ◀
            </button>

            <label
              class="relative flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-[#0056FB] cursor-pointer transition-colors shadow-2xs select-none"
              title="Cambiar fecha de consulta"
            >
              <span class="text-xs">📅</span>
              <span class="text-xs font-semibold text-slate-900 capitalize truncate max-w-[140px] sm:max-w-none">
                {{ formattedDateDisplay }}
              </span>
              <input
                type="date"
                [value]="currentDate"
                (change)="onDateInputChange($event)"
                class="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                title="Seleccionar fecha"
              />
            </label>

            <button
              type="button"
              (click)="dayChanged.emit(1)"
              class="w-7 h-7 flex items-center justify-center hover:bg-slate-200/80 active:scale-95 rounded-lg text-slate-700 transition-all font-bold shrink-0 cursor-pointer"
              title="Día siguiente"
            >
              ▶
            </button>

            @if (!isViewingToday()) {
              <button
                type="button"
                (click)="todayClicked.emit()"
                class="px-2 py-1 bg-blue-50 text-[#0056FB] hover:bg-blue-100 rounded-lg text-[10px] font-bold uppercase transition-colors shrink-0 cursor-pointer"
                title="Volver al día de hoy"
              >
                Hoy
              </button>
            }
          </div>
        </div>

        <!-- Filtros (Por Defecto Web Pública, Admin, Todas) y Orden -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <!-- Pestañas de Filtro -->
          <div class="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100/90 border border-slate-200/80 text-xs w-full sm:w-auto">
            <button
              type="button"
              (click)="feedFilter.set('web')"
              class="flex-1 sm:flex-initial py-1 px-3 rounded-lg text-xs font-sans flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              [class.bg-white]="feedFilter() === 'web'"
              [class.text-blue-700]="feedFilter() === 'web'"
              [class.shadow-xs]="feedFilter() === 'web'"
              [class.font-semibold]="feedFilter() === 'web'"
              [class.text-slate-600]="feedFilter() !== 'web'"
            >
              <span>🌐 Solo Web</span>
              <span
                class="text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold"
                [ngClass]="feedFilter() === 'web' ? 'bg-blue-100 text-blue-700' : 'bg-slate-200 text-slate-500'"
              >
                {{ dayWebBookingsCount() }}
              </span>
            </button>

            <button
              type="button"
              (click)="feedFilter.set('admin')"
              class="flex-1 sm:flex-initial py-1 px-3 rounded-lg text-xs font-sans flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              [class.bg-white]="feedFilter() === 'admin'"
              [class.text-slate-900]="feedFilter() === 'admin'"
              [class.shadow-xs]="feedFilter() === 'admin'"
              [class.font-semibold]="feedFilter() === 'admin'"
              [class.text-slate-600]="feedFilter() !== 'admin'"
            >
              <span>🏢 Admin / Mostrador</span>
              <span
                class="text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold"
                [ngClass]="feedFilter() === 'admin' ? 'bg-slate-200 text-slate-800' : 'bg-slate-200 text-slate-500'"
              >
                {{ dayAdminBookingsCount() }}
              </span>
            </button>

            <button
              type="button"
              (click)="feedFilter.set('all')"
              class="flex-1 sm:flex-initial py-1 px-3 rounded-lg text-xs font-sans flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              [class.bg-white]="feedFilter() === 'all'"
              [class.text-slate-900]="feedFilter() === 'all'"
              [class.shadow-xs]="feedFilter() === 'all'"
              [class.font-semibold]="feedFilter() === 'all'"
              [class.text-slate-600]="feedFilter() !== 'all'"
            >
              <span>Todas</span>
              <span
                class="text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold"
                [ngClass]="feedFilter() === 'all' ? 'bg-slate-200 text-slate-800' : 'bg-slate-200 text-slate-500'"
              >
                {{ dayAllBookings().length }}
              </span>
            </button>
          </div>

          <!-- Selector de Orden -->
          <div class="flex items-center gap-1.5 text-xs text-slate-500 self-end sm:self-auto">
            <span class="text-[11px] font-mono">Ordenar:</span>
            <div class="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-[11px] font-mono">
              <button
                type="button"
                (click)="feedSort.set('recent')"
                class="px-2 py-0.5 rounded-md transition-all cursor-pointer"
                [class.bg-white]="feedSort() === 'recent'"
                [class.text-slate-900]="feedSort() === 'recent'"
                [class.font-bold]="feedSort() === 'recent'"
                [class.shadow-xs]="feedSort() === 'recent'"
                title="Ver primero las reservas creadas más recientemente"
              >
                ⚡ Más recientes
              </button>
              <button
                type="button"
                (click)="feedSort.set('schedule')"
                class="px-2 py-0.5 rounded-md transition-all cursor-pointer"
                [class.bg-white]="feedSort() === 'schedule'"
                [class.text-slate-900]="feedSort() === 'schedule'"
                [class.font-bold]="feedSort() === 'schedule'"
                [class.shadow-xs]="feedSort() === 'schedule'"
                title="Ordenar por horario del turno en la cancha"
              >
                ⏰ Por horario
              </button>
            </div>
          </div>
        </div>

        <!-- Lista de Reservas (Cards Responsivas) -->
        @if (filteredDayBookings().length === 0) {
          <div class="py-10 px-4 text-center rounded-2xl bg-slate-50 border border-dashed border-slate-200 flex flex-col items-center justify-center gap-2">
            <span class="text-3xl">📭</span>
            <p class="text-xs text-slate-600 font-sans max-w-sm">
              @if (feedFilter() === 'web') {
                No hay reservas realizadas por clientes desde el portal público para esta fecha.
              } @else if (feedFilter() === 'admin') {
                No hay reservas registradas manualmente por administradores o recepcionistas para esta fecha.
              } @else {
                No hay reservas registradas para esta fecha.
              }
            </p>
            <button
              type="button"
              (click)="openNewBookingModal.emit()"
              class="mt-2 px-3 py-1.5 rounded-xl bg-[#0056FB] hover:bg-[#0048d6] text-white text-xs font-mono font-semibold transition-all shadow-xs active:scale-95 cursor-pointer"
            >
              + Nueva Reserva
            </button>
          </div>
        } @else {
          <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            @for (b of filteredDayBookings(); track b.id) {
              <div
                (click)="selectBooking.emit(b)"
                class="p-3.5 rounded-2xl border border-slate-200 bg-white hover:border-blue-600 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-3 text-left relative group active:scale-95"
                [class.border-blue-300]="b.origin === 'public'"
                [class.bg-blue-50]="b.origin === 'public'"
              >
                <!-- Fila Superior: Origen, Estado y Hora de Creación -->
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <div class="flex items-center gap-1.5">
                    @if (b.origin === 'public') {
                      <span class="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-[10px] font-mono font-bold tracking-wider uppercase border border-blue-200 flex items-center gap-1">
                        <span>🌐</span> Web Cliente
                      </span>
                    } @else if (b.origin === 'admin') {
                      <span class="px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 text-[10px] font-mono font-bold tracking-wider uppercase border border-purple-200 flex items-center gap-1">
                        <span>🏢</span> Admin
                      </span>
                    } @else {
                      <span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-mono font-bold tracking-wider uppercase border border-emerald-200 flex items-center gap-1">
                        <span>📋</span> Mostrador
                      </span>
                    }

                    <span
                      class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider"
                      [ngClass]="{
                        'bg-emerald-50 text-emerald-700 border border-emerald-200': b.status === 'confirmed',
                        'bg-blue-50 text-blue-700 border border-blue-200': b.status === 'completed',
                        'bg-amber-50 text-amber-700 border border-amber-200': b.status === 'held',
                        'bg-rose-50 text-rose-700 border border-rose-200': b.status === 'cancelled',
                        'bg-slate-100 text-slate-600 border border-slate-200': b.status === 'no_show'
                      }"
                    >
                      {{ b.status === 'confirmed' ? 'Confirmada' : (b.status === 'completed' ? 'Finalizada' : (b.status === 'held' ? 'En Espera' : (b.status === 'cancelled' ? 'Cancelada' : 'No Asistió'))) }}
                    </span>
                  </div>

                  @if (b.created_at) {
                    <span class="text-[10px] font-mono text-slate-400" [title]="'Creada: ' + formatCreatedAt(b.created_at)">
                      ⏱ {{ formatRelativeCreatedAt(b.created_at) }}
                    </span>
                  }
                </div>

                <!-- Datos Principales: Cliente, Cancha y Horario -->
                <div>
                  <div class="flex items-center justify-between gap-1">
                    <h4 class="font-bold text-slate-900 text-sm font-sans truncate group-hover:text-[#0056FB] transition-colors">
                      {{ b.customer_name }}
                    </h4>
                    <span class="text-[11px] font-mono text-slate-400 shrink-0">#{{ b.code }}</span>
                  </div>

                  <div class="flex items-center gap-2 mt-1.5 text-xs text-slate-600 font-sans flex-wrap">
                    <span class="inline-flex items-center gap-1 font-medium text-slate-700">
                      <span>🎾</span> {{ getCourtNameById(b.court_id) }}
                    </span>
                    <span>•</span>
                    <span class="inline-flex items-center gap-1 font-mono font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">
                      <span>⏰</span> {{ formatItemTime(b.period_start, b.period_end) }}
                    </span>
                  </div>
                </div>

                <!-- Fila Inferior: Precio, Contacto y Acciones -->
                <div class="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5">
                    <span class="font-mono text-xs sm:text-sm font-bold text-slate-900">
                      {{ (b.price_cents / 100).toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }) }}
                    </span>
                    <span
                      class="text-[9px] font-mono uppercase px-1.5 py-0.2 rounded font-semibold"
                      [ngClass]="b.payment_status === 'paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'"
                    >
                      {{ b.payment_status === 'paid' ? 'Pagado' : 'Pendiente' }}
                    </span>
                  </div>

                  <div class="flex items-center gap-1.5">
                    @if (b.customer_phone) {
                      <a
                        [href]="getWhatsAppLink(b)"
                        target="_blank"
                        (click)="$event.stopPropagation()"
                        class="w-7 h-7 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center text-xs transition-colors shadow-2xs active:scale-95"
                        title="Abrir WhatsApp para confirmar reserva"
                      >
                        💬
                      </a>
                    }
                    <button
                      type="button"
                      (click)="selectBooking.emit(b); $event.stopPropagation()"
                      class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-mono font-semibold transition-colors active:scale-95 cursor-pointer"
                    >
                      Detalle
                    </button>
                  </div>
                </div>
              </div>
            }
          </div>
        }
      </div>

      <!-- MOBILE BOTTOM FLOATING BAR -->
      <div class="sm:hidden fixed bottom-4 left-4 right-4 z-40 flex items-center gap-2 p-2 rounded-2xl bg-slate-950/90 backdrop-blur-md border border-slate-800 shadow-2xl">
        <button
          type="button"
          (click)="openNewBookingModal.emit()"
          class="flex-1 py-2.5 px-3 rounded-xl bg-[#0056FB] text-white font-mono text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 shadow-md"
        >
          <span>+ Nueva Reserva</span>
        </button>

        <button
          type="button"
          (click)="openNewBlockModal.emit({})"
          class="py-2.5 px-3 rounded-xl bg-slate-800 text-slate-200 font-mono text-xs font-medium uppercase tracking-wider flex items-center justify-center gap-1 active:scale-95"
          title="Bloquear canchas"
        >
          <span>🔒 Bloquear</span>
        </button>

        <button
          type="button"
          (click)="cycleViewMode()"
          class="py-2.5 px-3 rounded-xl bg-slate-800 text-slate-200 font-mono text-xs font-medium uppercase tracking-wider flex items-center justify-center active:scale-95"
          title="Cambiar vista (Día / Semana / Agenda)"
        >
          <span>{{ viewMode() === 'day' ? '📆' : viewMode() === 'week' ? '📋' : '📅' }}</span>
        </button>
      </div>
    </div>
  `
})
export class ClubTimelineViewComponent implements OnInit {
  ngOnInit(): void {
    // Default is calendar day mode on all devices as requested
  }

  readonly _courts = signal<AdminCourt[]>([]);
  @Input({ required: true }) set courts(val: AdminCourt[]) {
    this._courts.set(val || []);
  }
  get courts(): AdminCourt[] {
    return this._courts();
  }

  readonly _bookings = signal<AdminBooking[]>([]);
  @Input({ required: true }) set bookings(val: AdminBooking[]) {
    this._bookings.set(val || []);
  }
  get bookings(): AdminBooking[] {
    return this._bookings();
  }

  readonly _blocks = signal<AdminBlock[]>([]);
  @Input() set blocks(val: AdminBlock[]) {
    this._blocks.set(val || []);
  }
  get blocks(): AdminBlock[] {
    return this._blocks();
  }

  readonly _currentDate = signal<string>('');
  @Input({ required: true }) set currentDate(val: string) {
    this._currentDate.set(val || '');
  }
  get currentDate(): string {
    return this._currentDate();
  }

  readonly _formattedDateDisplay = signal<string>('');
  @Input({ required: true }) set formattedDateDisplay(val: string) {
    this._formattedDateDisplay.set(val || '');
  }
  get formattedDateDisplay(): string {
    return this._formattedDateDisplay();
  }

  readonly _businessHours = signal<BusinessHoursAdminResponse[]>([]);
  @Input() set businessHours(val: BusinessHoursAdminResponse[]) {
    this._businessHours.set(val || []);
  }
  get businessHours(): BusinessHoursAdminResponse[] {
    return this._businessHours();
  }

  @Output() dayChanged = new EventEmitter<number>();
  @Output() dateSelected = new EventEmitter<string>();
  @Output() todayClicked = new EventEmitter<void>();
  @Output() openNewBookingModal = new EventEmitter<void>();
  @Output() openNewBlockModal = new EventEmitter<{ courtId?: string; hourStr?: string }>();
  @Output() slotClicked = new EventEmitter<{ courtId: string; hourStr: string; dateStr?: string }>();
  @Output() selectBooking = new EventEmitter<AdminBooking>();
  @Output() selectBlock = new EventEmitter<AdminBlock>();
  @Output() openShareModal = new EventEmitter<void>();
  @Input() isSyncing = false;
  @Output() refreshClicked = new EventEmitter<void>();

  // Interactive UI State
  readonly viewMode = signal<TimelineViewMode>('day');
  readonly selectedCourtFilter = signal<string>('all');
  readonly feedFilter = signal<'web' | 'admin' | 'all'>('web');
  readonly feedSort = signal<'recent' | 'schedule'>('recent');

  readonly dayAllBookings = computed<AdminBooking[]>(() => {
    const cur = this._currentDate();
    if (!cur) return [];
    const dayStart = new Date(`${cur}T00:00:00-05:00`).getTime();
    const dayEnd = new Date(`${cur}T23:59:59-05:00`).getTime();

    return this._bookings().filter((b) => {
      const bStart = new Date(b.period_start).getTime();
      const bEnd = new Date(b.period_end).getTime();
      return dayStart < bEnd && dayEnd > bStart;
    });
  });

  readonly dayWebBookingsCount = computed<number>(() => {
    return this.dayAllBookings().filter((b) => b.origin === 'public').length;
  });

  readonly dayAdminBookingsCount = computed<number>(() => {
    return this.dayAllBookings().filter((b) => b.origin === 'admin' || b.origin === 'staff').length;
  });

  readonly filteredDayBookings = computed<AdminBooking[]>(() => {
    const all = this.dayAllBookings();
    const filter = this.feedFilter();
    let list = all;
    if (filter === 'web') {
      list = all.filter((b) => b.origin === 'public');
    } else if (filter === 'admin') {
      list = all.filter((b) => b.origin === 'admin' || b.origin === 'staff');
    }

    const sortMode = this.feedSort();
    return [...list].sort((a, b) => {
      if (sortMode === 'recent') {
        const timeA = a.created_at ? new Date(a.created_at).getTime() : new Date(a.period_start).getTime();
        const timeB = b.created_at ? new Date(b.created_at).getTime() : new Date(b.period_start).getTime();
        return timeB - timeA;
      } else {
        return new Date(a.period_start).getTime() - new Date(b.period_start).getTime();
      }
    });
  });

  readonly currentDayOperatingHours = computed<BusinessHoursAdminResponse | undefined>(() => {
    const cur = this._currentDate();
    const bHours = this._businessHours();
    if (!cur || !bHours || bHours.length === 0) return undefined;

    const [y, m, d] = cur.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    const jsDay = dateObj.getDay();
    const weekday = jsDay === 0 ? 6 : jsDay - 1;

    return bHours.find((bh) => bh.weekday === weekday);
  });

  readonly isCurrentDayClosed = computed<boolean>(() => {
    const bHours = this._businessHours();
    if (!bHours || bHours.length === 0) return false;
    return this.currentDayOperatingHours() === undefined;
  });

  readonly timelineRows = computed<TimelineRow[]>(() => {
    const bHours = this._businessHours();
    const mode = this.viewMode();
    const curDate = this._currentDate();
    const bookings = this._bookings();
    const blocks = this._blocks();

    // Default fallback if no business hours are configured yet
    let minHour = 7;
    let maxHour = 22;

    if (bHours && bHours.length > 0) {
      if (mode === 'day') {
        const dayConfig = this.currentDayOperatingHours();
        if (dayConfig) {
          minHour = parseInt(dayConfig.opens_at.split(':')[0], 10);
          const closeH = parseInt(dayConfig.closes_at.split(':')[0], 10);
          if (dayConfig.closes_next_day) {
            // Closes at midnight or early morning next day (00:00 or later)
            // If it closes at 00:00 (midnight), the last turn is 23:00 (11:00 pm)
            maxHour = closeH === 0 ? 23 : (closeH <= 6 ? 23 : closeH);
          } else {
            maxHour = (closeH === 0 || closeH === 24) ? 23 : closeH;
          }
        }
      } else {
        // Week view or List view: span across all configured open days
        const openHours = bHours.map((h) => parseInt(h.opens_at.split(':')[0], 10));
        const closeHours = bHours.map((h) => {
          const ch = parseInt(h.closes_at.split(':')[0], 10);
          if (h.closes_next_day || ch === 0 || ch === 24) return 23;
          return ch;
        });
        if (openHours.length > 0) {
          minHour = Math.min(...openHours);
        }
        if (closeHours.length > 0) {
          maxHour = Math.max(...closeHours);
        }
      }
    }

    // Expand range if an existing booking or block falls outside normal business hours
    const dateFilter = mode === 'day' ? curDate : null;
    for (const b of bookings) {
      if (dateFilter && !b.period_start.startsWith(dateFilter)) continue;
      const bDate = new Date(b.period_start);
      const bHour = new Date(bDate.toLocaleString('en-US', { timeZone: 'America/Bogota' })).getHours();
      if (bHour < minHour) minHour = bHour;
      if (bHour > maxHour) maxHour = bHour;
    }
    for (const blk of blocks) {
      if (dateFilter && !blk.period_start.startsWith(dateFilter)) continue;
      const blkDate = new Date(blk.period_start);
      const blkHour = new Date(blkDate.toLocaleString('en-US', { timeZone: 'America/Bogota' })).getHours();
      if (blkHour < minHour) minHour = blkHour;
      if (blkHour > maxHour) maxHour = blkHour;
    }

    if (minHour < 0) minHour = 0;
    if (maxHour > 23) maxHour = 23;
    if (minHour > maxHour) {
      minHour = 7;
      maxHour = 22;
    }

    const rows: TimelineRow[] = [];
    for (let h = minHour; h <= maxHour; h++) {
      rows.push({
        hourStr: `${h.toString().padStart(2, '0')}:00`,
        hourNum: h
      });
    }
    return rows;
  });

  // Week Days computation (7 days: Monday to Sunday)
  readonly weekDays = computed<WeekDayItem[]>(() => {
    const cur = this._currentDate();
    const allBookings = this._bookings();
    const allBlocks = this._blocks();
    if (!cur) return [];
    const [y, m, d] = cur.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    const dayOfWeek = dateObj.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(y, m - 1, d + diffToMonday);

    const todayStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Bogota',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());

    const result: WeekDayItem[] = [];
    const dayNames = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
    const monthNames = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

    for (let i = 0; i < 7; i++) {
      const dt = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      const dtYear = dt.getFullYear();
      const dtMonth = (dt.getMonth() + 1).toString().padStart(2, '0');
      const dtDay = dt.getDate().toString().padStart(2, '0');
      const dtStr = `${dtYear}-${dtMonth}-${dtDay}`;

      const dayStart = new Date(`${dtStr}T00:00:00-05:00`).getTime();
      const dayEnd = new Date(`${dtStr}T23:59:59-05:00`).getTime();

      const bCount = allBookings.filter(b => {
        const bStart = new Date(b.period_start).getTime();
        const bEnd = new Date(b.period_end).getTime();
        return dayStart < bEnd && dayEnd > bStart && (b.status === 'confirmed' || b.status === 'completed');
      }).length;

      const blkCount = allBlocks.some(blk => {
        const blkStart = new Date(blk.period_start).getTime();
        const blkEnd = new Date(blk.period_end).getTime();
        return dayStart < blkEnd && dayEnd > blkStart;
      });

      result.push({
        dateStr: dtStr,
        dayName: dayNames[i],
        dayNumber: dt.getDate(),
        monthName: monthNames[dt.getMonth()],
        isToday: dtStr === todayStr,
        isSelected: dtStr === cur,
        bookingCount: bCount,
        hasBlocks: blkCount
      });
    }

    return result;
  });

  get weekRangeDisplay(): string {
    const days = this.weekDays();
    if (!days.length) return '';
    const first = days[0];
    const last = days[6];
    return `${first.dayNumber} ${first.monthName} - ${last.dayNumber} ${last.monthName}`;
  }

  get activeCourtNameForWeek(): string {
    const filter = this.selectedCourtFilter();
    const all = this._courts();
    if (filter === 'all') {
      return all[0] ? `${all[0].name} (${all[0].sport})` : 'Cancha 1';
    }
    const c = all.find(item => item.id === filter);
    return c ? `${c.name} (${c.sport})` : 'Cancha';
  }

  // Filtered courts based on active court pill (reacts to both filter and courts signal)
  readonly displayedCourts = computed(() => {
    const filter = this.selectedCourtFilter();
    const all = this._courts();
    if (filter === 'all') return all;
    return all.filter(c => c.id === filter);
  });

  get dayGridColumnsStyle(): string {
    const count = this.displayedCourts().length;
    if (count <= 1) {
      return '70px 1fr';
    }
    return `75px repeat(${count}, minmax(180px, 1fr))`;
  }

  get dayGridMinWidth(): string {
    const count = this.displayedCourts().length;
    if (count <= 1) return '100%';
    return `${Math.max(count * 180 + 75, 600)}px`;
  }

  // Daily stats for selected day
  get dayBookingsCount(): number {
    const cur = this._currentDate();
    if (!cur) return 0;
    const dayStart = new Date(`${cur}T00:00:00-05:00`).getTime();
    const dayEnd = new Date(`${cur}T23:59:59-05:00`).getTime();

    return this._bookings().filter(b => {
      const bStart = new Date(b.period_start).getTime();
      const bEnd = new Date(b.period_end).getTime();
      return dayStart < bEnd && dayEnd > bStart && (b.status === 'confirmed' || b.status === 'completed');
    }).length;
  }

  get dayRevenueCents(): number {
    const cur = this._currentDate();
    if (!cur) return 0;
    const dayStart = new Date(`${cur}T00:00:00-05:00`).getTime();
    const dayEnd = new Date(`${cur}T23:59:59-05:00`).getTime();

    return this._bookings()
      .filter(b => {
        const bStart = new Date(b.period_start).getTime();
        const bEnd = new Date(b.period_end).getTime();
        return dayStart < bEnd && dayEnd > bStart && (b.status === 'confirmed' || b.status === 'completed');
      })
      .reduce((acc, b) => acc + (b.price_cents || 0), 0);
  }

  get dayPaidRevenueCents(): number {
    const cur = this._currentDate();
    if (!cur) return 0;
    const dayStart = new Date(`${cur}T00:00:00-05:00`).getTime();
    const dayEnd = new Date(`${cur}T23:59:59-05:00`).getTime();

    return this._bookings()
      .filter(b => {
        const bStart = new Date(b.period_start).getTime();
        const bEnd = new Date(b.period_end).getTime();
        return dayStart < bEnd && dayEnd > bStart && (b.status === 'confirmed' || b.status === 'completed') && b.payment_status === 'paid';
      })
      .reduce((acc, b) => acc + (b.price_cents || 0), 0);
  }

  get dayPendingRevenueCents(): number {
    const cur = this._currentDate();
    if (!cur) return 0;
    const dayStart = new Date(`${cur}T00:00:00-05:00`).getTime();
    const dayEnd = new Date(`${cur}T23:59:59-05:00`).getTime();

    return this._bookings()
      .filter(b => {
        const bStart = new Date(b.period_start).getTime();
        const bEnd = new Date(b.period_end).getTime();
        return dayStart < bEnd && dayEnd > bStart && (b.status === 'confirmed' || b.status === 'completed') && b.payment_status !== 'paid';
      })
      .reduce((acc, b) => acc + (b.price_cents || 0), 0);
  }

  get todayBlocksCount(): number {
    const cur = this._currentDate();
    const blks = this._blocks();
    if (!cur || !blks.length) return 0;
    const dayStart = new Date(`${cur}T00:00:00-05:00`).getTime();
    const dayEnd = new Date(`${cur}T23:59:59-05:00`).getTime();

    return blks.filter((b) => {
      const bStart = new Date(b.period_start).getTime();
      const bEnd = new Date(b.period_end).getTime();
      return dayStart < bEnd && dayEnd > bStart;
    }).length;
  }

  readonly chronologicalEntries = computed(() => {
    const filter = this.selectedCourtFilter();
    const cur = this._currentDate();
    if (!cur) return [];

    const dayStart = new Date(`${cur}T00:00:00-05:00`).getTime();
    const dayEnd = new Date(`${cur}T23:59:59-05:00`).getTime();

    const entries: {
      type: 'booking' | 'block';
      start: number;
      booking?: AdminBooking;
      block?: AdminBlock;
      uniqueKey: string;
    }[] = [];

    for (const b of this._bookings()) {
      if (filter !== 'all' && b.court_id !== filter) continue;
      const bStart = new Date(b.period_start).getTime();
      const bEnd = new Date(b.period_end).getTime();
      if (dayStart < bEnd && dayEnd > bStart) {
        entries.push({
          type: 'booking',
          start: bStart,
          booking: b,
          uniqueKey: `booking-${b.id}`
        });
      }
    }

    for (const blk of this._blocks()) {
      if (filter !== 'all' && blk.court_id && blk.court_id !== filter) continue;
      const bStart = new Date(blk.period_start).getTime();
      const bEnd = new Date(blk.period_end).getTime();
      if (dayStart < bEnd && dayEnd > bStart) {
        entries.push({
          type: 'block',
          start: bStart,
          block: blk,
          uniqueKey: `block-${blk.id}`
        });
      }
    }

    return entries.sort((a, b) => a.start - b.start);
  });

  onDateInputChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input?.value) {
      this.dateSelected.emit(input.value);
    }
  }

  cycleViewMode(): void {
    const current = this.viewMode();
    if (current === 'day') this.viewMode.set('week');
    else if (current === 'week') this.viewMode.set('list');
    else this.viewMode.set('day');
  }

  cleanPhoneForWhatsApp(phone: string): string {
    const clean = phone.replace(/\D/g, '');
    if (clean.length === 10) return `57${clean}`;
    return clean;
  }

  getCourtNameById(courtId: string | null | undefined): string {
    if (!courtId) return 'Todas las Canchas';
    const court = this.courts.find(c => c.id === courtId);
    return court ? `${court.name} (${court.sport})` : 'Cancha';
  }

  formatItemTime(startIso: string, endIso: string): string {
    const start = new Date(startIso);
    const end = new Date(endIso);
    const sh = start.toLocaleTimeString('es-CO', {
      timeZone: 'America/Bogota',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
    const eh = end.toLocaleTimeString('es-CO', {
      timeZone: 'America/Bogota',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
    return `${sh} - ${eh}`;
  }

  getBlockForCell(dateStr: string, courtId: string, hourNum: number): AdminBlock | undefined {
    const blks = this._blocks();
    if (!dateStr || !blks.length) return undefined;
    const hStr = hourNum.toString().padStart(2, '0');
    const cellStart = new Date(`${dateStr}T${hStr}:00:00-05:00`).getTime();
    const cellEnd = cellStart + 3600000;

    return blks.find((b) => {
      if (b.court_id && b.court_id !== courtId) return false;
      const bStart = new Date(b.period_start).getTime();
      const bEnd = new Date(b.period_end).getTime();
      return cellStart < bEnd && cellEnd > bStart;
    });
  }

  getBookingForCell(dateStr: string, courtId: string, hourNum: number): AdminBooking | undefined {
    const bkgs = this._bookings();
    if (!dateStr || !bkgs.length) return undefined;
    const hStr = hourNum.toString().padStart(2, '0');
    const cellStart = new Date(`${dateStr}T${hStr}:00:00-05:00`).getTime();
    const cellEnd = cellStart + 3600000;

    const matching = bkgs.filter((b) => {
      if (b.court_id !== courtId) return false;
      if (b.status === 'cancelled' || b.status === 'expired') return false;
      const bStart = new Date(b.period_start).getTime();
      const bEnd = new Date(b.period_end).getTime();
      return cellStart < bEnd && cellEnd > bStart;
    });

    if (!matching.length) return undefined;
    // Prefer confirmed/completed bookings if any, otherwise held
    return matching.find((b) => b.status === 'confirmed' || b.status === 'completed') || matching[0];
  }

  getBlockIcon(kind: string): string {
    switch (kind) {
      case 'tournament': return '🏆';
      case 'maintenance': return '🛠️';
      case 'event': return '🎪';
      case 'weather': return '🌧️';
      case 'closure': return '⛔';
      default: return '🔒';
    }
  }

  getBlockKindLabel(kind: string): string {
    switch (kind) {
      case 'tournament': return 'Torneo';
      case 'maintenance': return 'Mantenimiento';
      case 'event': return 'Evento';
      case 'weather': return 'Clima';
      case 'closure': return 'Cierre';
      default: return 'Bloqueado';
    }
  }

  getBlockBadgeClass(kind: string): string {
    switch (kind) {
      case 'tournament':
        return 'bg-purple-50/95 border-purple-400 text-purple-900 hover:border-purple-600 border-l-purple-600';
      case 'maintenance':
        return 'bg-amber-50/95 border-amber-400 text-amber-950 hover:border-amber-600 border-l-amber-600';
      case 'event':
        return 'bg-indigo-50/95 border-indigo-400 text-indigo-950 hover:border-indigo-600 border-l-indigo-600';
      case 'weather':
        return 'bg-sky-50/95 border-sky-400 text-sky-950 hover:border-sky-600 border-l-sky-600';
      case 'closure':
        return 'bg-rose-50/95 border-rose-400 text-rose-950 hover:border-rose-600 border-l-rose-600';
      default:
        return 'bg-slate-100 border-slate-300 text-slate-800 hover:border-slate-500 border-l-slate-600';
    }
  }

  getSportIcon(sport?: string): string {
    if (!sport) return '🎾';
    const s = sport.toLowerCase();
    if (s.includes('futbol') || s.includes('fútbol')) return '⚽';
    if (s.includes('padel') || s.includes('pádel')) return '🎾';
    if (s.includes('tenis') || s.includes('tennis')) return '🎾';
    if (s.includes('basket') || s.includes('baloncesto')) return '🏀';
    return '🏟️';
  }

  parseHour(timeStr?: string): number {
    if (!timeStr) return 0;
    return parseInt(timeStr.split(':')[0], 10);
  }

  formatHourAmPm(h: number): string {
    const period = h >= 12 ? 'pm' : 'am';
    let hour = h % 12;
    if (hour === 0) hour = 12;
    return `${hour}:00 ${period}`;
  }

  formatBlockTime(block: AdminBlock): string {
    const start = new Date(block.period_start);
    const end = new Date(block.period_end);
    const sh = start.toLocaleTimeString('es-CO', {
      timeZone: 'America/Bogota',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
    const eh = end.toLocaleTimeString('es-CO', {
      timeZone: 'America/Bogota',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
    return `${sh} - ${eh}`;
  }

  getBookingBadgeClass(status: string): string {
    switch (status) {
      case 'confirmed':
        return 'bg-blue-50/90 border-blue-200 text-[#0056FB] hover:border-[#0056FB] border-l-[#0056FB]';
      case 'completed':
        return 'bg-emerald-50/90 border-emerald-200 text-emerald-800 hover:border-emerald-500 border-l-emerald-600';
      case 'held':
        return 'bg-amber-50/90 border-amber-300 text-amber-900 hover:border-amber-500 border-l-amber-500';
      case 'no_show':
        return 'bg-purple-50/90 border-purple-200 text-purple-800 hover:border-purple-500 border-l-purple-500';
      case 'cancelled':
        return 'bg-slate-50 border-slate-200 text-slate-400 line-through border-l-slate-400';
      default:
        return 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-400 border-l-slate-500';
    }
  }

  getBookingStatusLabel(status?: string): string {
    if (!status) return '';
    switch (status) {
      case 'confirmed':
        return 'Confirmada';
      case 'held':
        return 'En proceso...';
      case 'completed':
        return 'Finalizada';
      case 'cancelled':
        return 'Cancelada';
      case 'no_show':
        return 'No asistió';
      case 'expired':
        return 'Expirada';
      default:
        return status;
    }
  }

  isViewingToday(): boolean {
    const cur = this._currentDate();
    const todayStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Bogota',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
    return cur === todayStr;
  }

  formatCreatedAt(isoStr?: string): string {
    if (!isoStr) return '';
    try {
      const dt = new Date(isoStr);
      return dt.toLocaleTimeString('es-CO', {
        timeZone: 'America/Bogota',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });
    } catch {
      return '';
    }
  }

  formatRelativeCreatedAt(isoStr?: string): string {
    if (!isoStr) return '';
    try {
      const diffMs = Date.now() - new Date(isoStr).getTime();
      const diffMin = Math.floor(diffMs / 60000);
      if (diffMin < 1) return 'Hace un momento';
      if (diffMin < 60) return `Hace ${diffMin} min`;
      const diffHours = Math.floor(diffMin / 60);
      if (diffHours < 24) return `Hace ${diffHours} h`;
      return new Date(isoStr).toLocaleDateString('es-CO', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });
    } catch {
      return '';
    }
  }

  getWhatsAppLink(b: AdminBooking): string {
    if (!b.customer_phone) return '#';
    const phone = this.cleanPhoneForWhatsApp(b.customer_phone);
    const timeDisplay = this.formatItemTime(b.period_start, b.period_end);
    const msg = `¡Hola ${b.customer_name}! Te saludamos del club. Confirmamos tu turno de reserva:\n📍 Cancha: ${b.court_name || 'Cancha'}\n⏰ Horario: ${timeDisplay}\n🎫 Código: ${b.code}\n¡Te esperamos!`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  }
}
