import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal
} from '@angular/core';
import { CommonModule, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { AuthStore } from '../../../../core/state/auth.store';
import {
  AdminBlock,
  AdminBooking,
  AdminCourt,
  AdminCourtCreate,
  AdminCreateBlock,
  BusinessHourItem,
  BusinessHoursAdminResponse,
  ClubAdminService,
  ClubDashboardInfo,
  ClubLayout,
  ClubStaffCreate,
  ClubStaffMember
} from '../../services/club-admin.service';

import { ClubTimelineViewComponent } from '../../components/timeline-view/club-timeline-view.component';
import { ClubCourtsManagerComponent } from '../../components/courts-manager/club-courts-manager.component';
import { ClubLayoutEditorComponent } from '../../components/layout-editor/club-layout-editor.component';
import { ClubBusinessHoursManagerComponent } from '../../components/business-hours-manager/club-business-hours-manager.component';
import { ClubStaffManagerComponent } from '../../components/staff-manager/club-staff-manager.component';
import { ClubStatsViewComponent } from '../../components/stats-view/club-stats-view.component';
import { ClubLocationManagerComponent } from '../../components/location-manager/club-location-manager.component';
import { COUNTRY_DIAL_CODES, DEFAULT_DIAL_CODE } from '../../../../core/constants/country-codes';
import { ClubNotificationService, ClubNotification } from '../../../../core/services/club-notification.service';
import {
  courtLabel,
  courtParts,
  durationLabel,
  formatMoney,
  fromMinutes,
  initials,
  isoToLocal,
  longDate,
  parseYmd,
  shortDate,
  timeRange,
  toMinutes,
  clockText
} from '../../../../shared/format';
import { sportLabel } from '../../../../shared/sports';
import { IconName } from '../../../../shared/ui/icons';
import { BLOCK_KINDS, blockKindInfo } from '../../../../shared/block-kinds';
import { KDrawerComponent } from '../../../../shared/ui/k-drawer.component';
import { KIconComponent } from '../../../../shared/ui/k-icon.component';
import { KLogoComponent } from '../../../../shared/ui/k-logo.component';
import { KModalComponent } from '../../../../shared/ui/k-modal.component';
import { KSwitchComponent } from '../../../../shared/ui/k-switch.component';
import { KStatus, KStatusTagComponent } from '../../../../shared/ui/k-status-tag.component';

export type AdminDashboardTab = 'timeline' | 'courts' | 'layout' | 'hours' | 'announcements' | 'staff' | 'stats' | 'location';

@Component({
  selector: 'app-club-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    NgTemplateOutlet,
    FormsModule,
    KDrawerComponent,
    KIconComponent,
    KLogoComponent,
    KModalComponent,
    KSwitchComponent,
    KStatusTagComponent,
    ClubTimelineViewComponent,
    ClubCourtsManagerComponent,
    ClubLayoutEditorComponent,
    ClubBusinessHoursManagerComponent,
    ClubStaffManagerComponent,
    ClubStatsViewComponent,
    ClubLocationManagerComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen bg-surface text-ink">
      <!-- Riel de secciones (escritorio) -->
      <nav class="k-rail fixed inset-y-0 left-0 z-30 hidden overflow-y-auto lg:flex" aria-label="Secciones del club">
        <div class="flex justify-center pb-4 pt-1"><k-logo [size]="40" [wordmark]="false" [inverted]="true" /></div>
        @for (item of navItems(); track item.tab) {
          <a [attr.href]="'#' + item.tab" [attr.aria-current]="activeTab() === item.tab ? 'page' : null" (click)="selectTab(item.tab, $event)">
            <k-icon [name]="item.icon" [size]="24" />
            {{ item.label }}
          </a>
        }
        <div class="mt-auto flex flex-col gap-1 pt-4">
          <a href="#compartir" (click)="openShareFromNav($event)"><k-icon name="share" [size]="24" /> Compartir</a>
          <a href="#salir" (click)="logoutFromNav($event)"><k-icon name="log-out" [size]="24" /> Salir</a>
        </div>
      </nav>

      <div class="min-w-0 lg:pl-24">
        <!-- Encabezado (celular) -->
        <header class="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-surface-raised px-4 py-2 lg:hidden">
          @if (clubInfo()?.logo_url) {
            <img [src]="clubInfo()?.logo_url" alt="" class="size-9 shrink-0 rounded-md object-cover" />
          } @else {
            <span class="flex size-9 shrink-0 items-center justify-center rounded-md bg-ink text-label font-bold text-surface-raised" aria-hidden="true">{{ clubInitials() }}</span>
          }
          <p class="m-0 min-w-0 flex-1 truncate font-display text-display-md uppercase">{{ sectionTitle() }}</p>
          <ng-container *ngTemplateOutlet="bell" />
        </header>

        <main class="mx-auto w-full max-w-[1600px] px-4 pb-24 pt-3 lg:px-8 lg:pb-10 lg:pt-6">
          @if (activeTab() !== 'timeline') {
            <div class="mb-3 lg:mb-4 hidden items-center justify-between gap-3 lg:gap-4 lg:flex">
              <div>
                <p class="m-0 text-label font-semibold text-ink-muted">{{ clubName() }}</p>
                <h1 class="m-0 font-display text-display-lg uppercase leading-none">{{ sectionTitle() }}</h1>
              </div>
              <ng-container *ngTemplateOutlet="bell" />
            </div>
          }

          @if (feedbackMessage() && !hasOpenPanel()) {
            <p class="k-alert k-alert--success mb-3 mt-0" role="status">
              <k-icon name="check" />
              <span class="flex-1">{{ feedbackMessage() }}</span>
              <button type="button" class="k-btn k-btn--ghost k-btn--icon -my-2 -mr-2 text-pagado-fg" aria-label="Cerrar aviso" (click)="feedbackMessage.set(null)"><k-icon name="close" [size]="18" /></button>
            </p>
          }
          @if (errorMessage() && !hasOpenPanel()) {
            <p class="k-alert k-alert--danger mb-3 mt-0" role="alert">
              <k-icon name="circle-alert" />
              <span class="flex-1">{{ errorMessage() }}</span>
              <button type="button" class="k-btn k-btn--ghost k-btn--icon -my-2 -mr-2 text-cancelada-fg" aria-label="Cerrar aviso" (click)="errorMessage.set(null)"><k-icon name="close" [size]="18" /></button>
            </p>
          }

          @if (activeTab() === 'timeline') {
            <app-club-timeline-view
              [courts]="courts()"
              [bookings]="bookings()"
              [blocks]="blocks()"
              [currentDate]="currentDate()"
              [businessHours]="businessHours()"
              [clubName]="clubName()"
              [isSyncing]="isSyncing()"
              (refreshClicked)="manualRefresh()"
              (dayChanged)="navigateDay($event)"
              (dateSelected)="setDate($event)"
              (todayClicked)="goToToday()"
              (openNewBookingModal)="openNewBookingModal()"
              (openBlockModal)="openNewBlockModal()"
              (slotClicked)="openSlotBooking($event.courtId, $event.hourStr, $event.dateStr)"
              (selectBooking)="openBookingDetails($event)"
              (quickPay)="quickPay($event)"
              (quickStatus)="quickStatus($event.booking, $event.status)"
              (selectBlock)="openBlockDetails($event)"
            >
              <span toolbar-end class="contents"><ng-container *ngTemplateOutlet="bell" /></span>
            </app-club-timeline-view>
          }

          @if (activeTab() === 'courts' && isOwnerOrAdmin()) {
          <app-club-courts-manager
            [courts]="courts()"
            (saveCourt)="handleSaveCourt($event)"
            (toggleActive)="handleToggleCourt($event)"
          />
        }

          @if (activeTab() === 'layout' && isOwnerOrAdmin()) {
          <app-club-layout-editor
            [courts]="courts()"
            [initialLayout]="layoutData()"
            [isSaving]="isSavingLayout()"
            (saveLayout)="handleSaveLayout($event)"
          />
        }

          @if (activeTab() === 'hours' && isOwnerOrAdmin()) {
          <div class="mb-3 lg:mb-4 flex justify-end">
            <button type="button" class="k-btn k-btn--brand" [disabled]="isSavingSettings() || isSavingHours()" (click)="saveHoursAndSettings()">
              <k-icon name="check" /> {{ isSavingSettings() || isSavingHours() ? 'Guardando…' : 'Guardar cambios' }}
            </button>
          </div>
          <div class="grid grid-cols-[minmax(0,1fr)] gap-3 lg:gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
            <app-club-business-hours-manager
              [hours]="businessHours()"
              [isSaving]="isSavingHours()"
              (save)="handleSaveHours($event)"
            />

            <div class="flex flex-col gap-3 lg:gap-4">
              <section class="rounded-lg border border-line bg-surface-raised p-3 lg:p-5" aria-labelledby="dur-titulo">
                <h2 id="dur-titulo" class="m-0 text-title font-bold">Duraciones</h2>
                <p class="m-0 text-label text-ink-muted">Lo que puede elegir el jugador.</p>
                <div class="mt-3 flex flex-wrap gap-2" role="group" aria-label="Duraciones habilitadas">
                  @for (choice of allDurationChoices; track choice.minutes) {
                    @let on = settingsAllowedDurations().includes(choice.minutes);
                    <button
                      type="button"
                      class="inline-flex min-h-10 lg:min-h-11 items-center gap-1.5 rounded-md border-2 px-4 text-body-strong"
                      [class]="on ? 'border-brand-600 bg-brand-50' : 'border-line bg-surface-raised text-ink-muted'"
                      [attr.aria-pressed]="on"
                      (click)="toggleDuration(choice.minutes)"
                    >
                      @if (on) { <k-icon name="check" [size]="16" [strokeWidth]="2.6" /> }
                      {{ durationText(choice.minutes) }}
                    </button>
                  }
                </div>
                @if (settingsAllowedDurations().length > 1) {
                  <p class="mb-2 mt-3 lg:mt-4 text-body-strong">La que aparece primero</p>
                  <div class="k-seg" role="group" aria-label="Duración predeterminada">
                    @for (min of settingsAllowedDurations(); track min) {
                      <button type="button" [attr.aria-selected]="settingsDefaultDuration() === min" (click)="settingsDefaultDuration.set(min)">{{ durationText(min) }}</button>
                    }
                  </div>
                }
              </section>

              <section class="rounded-lg border border-line bg-surface-raised p-3 lg:p-5" aria-labelledby="inicio-titulo">
                <h2 id="inicio-titulo" class="m-0 text-title font-bold">Inicio de los turnos</h2>
                <div class="k-seg mt-3" role="group" aria-label="Cada cuánto empieza un turno">
                  <button type="button" [attr.aria-selected]="settingsSlotStep() === null" (click)="settingsSlotStep.set(null)">En punto</button>
                  <button type="button" [attr.aria-selected]="settingsSlotStep() === 30" (click)="settingsSlotStep.set(30)">Cada 30 min</button>
                  <button type="button" [attr.aria-selected]="settingsSlotStep() === 60" (click)="settingsSlotStep.set(60)">Cada hora</button>
                </div>
                <p class="mb-0 mt-2 text-label text-ink-muted">"En punto" arranca los turnos según su duración: 6:00, 7:00, 8:00…</p>
              </section>

              <section class="rounded-lg border border-line bg-surface-raised p-3 lg:p-5" aria-labelledby="cancha-titulo">
                <h2 id="cancha-titulo" class="m-0 text-title font-bold">Elección de cancha</h2>
                <div class="mt-3 flex flex-col gap-2" role="radiogroup" aria-label="Cómo se elige la cancha">
                  <button
                    type="button"
                    role="radio"
                    class="flex flex-col rounded-lg border-2 p-3 text-left"
                    [class]="settingsCourtSelectionMode() === 'manual' ? 'border-brand-600 bg-brand-50' : 'border-line bg-surface-raised'"
                    [attr.aria-checked]="settingsCourtSelectionMode() === 'manual'"
                    (click)="settingsCourtSelectionMode.set('manual')"
                  >
                    <span class="text-body-strong">La elige el jugador</span>
                    <span class="text-label text-ink-muted">Ve el plano del club y escoge su cancha. Ideal si tus canchas son distintas o techadas.</span>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    class="flex flex-col rounded-lg border-2 p-3 text-left"
                    [class]="settingsCourtSelectionMode() === 'by_category' ? 'border-brand-600 bg-brand-50' : 'border-line bg-surface-raised'"
                    [attr.aria-checked]="settingsCourtSelectionMode() === 'by_category'"
                    (click)="settingsCourtSelectionMode.set('by_category')"
                  >
                    <span class="text-body-strong">Se asigna sola</span>
                    <span class="text-label text-ink-muted">El jugador elige deporte y hora, y Kancha le da una cancha libre. Ideal si tus canchas son iguales.</span>
                  </button>
                </div>
              </section>
            </div>
          </div>
        }

          @if (activeTab() === 'announcements' && isOwnerOrAdmin()) {
          <div class="mb-3 lg:mb-4 flex justify-end">
            <button type="button" class="k-btn k-btn--brand" [disabled]="isSavingSettings()" (click)="handleSaveSettings()">
              <k-icon name="check" /> {{ isSavingSettings() ? 'Guardando…' : 'Guardar anuncio' }}
            </button>
          </div>
          <section class="flex max-w-3xl flex-col gap-3 lg:gap-4 rounded-lg border border-line bg-surface-raised p-3 lg:p-5" aria-labelledby="anuncio-titulo">
            <div class="flex items-center justify-between gap-3">
              <div>
                <h2 id="anuncio-titulo" class="m-0 text-title font-bold">Anuncio en tu portal</h2>
                <p class="m-0 text-label text-ink-muted">Promociona un torneo, una promoción o un aviso. Los jugadores lo ven al reservar.</p>
              </div>
              <k-switch [checked]="announcementActive()" label="Mostrar el anuncio en el portal" (toggled)="announcementActive.set(!announcementActive())" />
            </div>

            <div class="grid gap-3 lg:gap-4 sm:grid-cols-2">
              <div class="k-field">
                <label class="k-label" for="an-etiqueta">Etiqueta</label>
                <select id="an-etiqueta" name="anEtiqueta" class="k-input" [ngModel]="announcementTag()" (ngModelChange)="announcementTag.set($event)">
                  @for (t of announcementTags(); track t) { <option [value]="t">{{ t }}</option> }
                </select>
              </div>
              <div class="k-field">
                <label class="k-label" for="an-titulo">Título</label>
                <input id="an-titulo" name="anTitulo" class="k-input" type="text" placeholder="Ej: Torneo relámpago de pádel" [ngModel]="announcementTitle()" (ngModelChange)="announcementTitle.set($event)" />
              </div>
            </div>
            <div class="k-field">
              <label class="k-label" for="an-desc">Descripción</label>
              <textarea id="an-desc" name="anDesc" rows="3" class="k-input h-auto py-3" placeholder="Ej: Inscripciones abiertas hasta el 15 de noviembre. Cupos limitados." [ngModel]="announcementDescription()" (ngModelChange)="announcementDescription.set($event)"></textarea>
            </div>
            <div class="k-field">
              <label class="k-label" for="an-imagen">Enlace del afiche (opcional)</label>
              <input id="an-imagen" name="anImagen" class="k-input" type="url" placeholder="https://ejemplo.com/afiche.jpg" [ngModel]="announcementImageUrl()" (ngModelChange)="announcementImageUrl.set($event)" />
            </div>

            <div class="k-field">
              <span class="k-label">Botón del anuncio</span>
              <div class="k-seg" role="group" aria-label="Qué hace el botón">
                <button type="button" [attr.aria-selected]="announcementActionType() === 'whatsapp'" (click)="announcementActionType.set('whatsapp')">WhatsApp</button>
                <button type="button" [attr.aria-selected]="announcementActionType() === 'link'" (click)="announcementActionType.set('link')">Enlace</button>
                <button type="button" [attr.aria-selected]="announcementActionType() === 'none'" (click)="announcementActionType.set('none')">Sin botón</button>
              </div>
            </div>
            @if (announcementActionType() !== 'none') {
              <div class="grid gap-3 lg:gap-4 sm:grid-cols-2">
                <div class="k-field">
                  <label class="k-label" for="an-boton">Texto del botón</label>
                  <input id="an-boton" name="anBoton" class="k-input" type="text" placeholder="Ej: Escribir al club" [ngModel]="announcementActionLabel()" (ngModelChange)="announcementActionLabel.set($event)" />
                </div>
                @if (announcementActionType() === 'whatsapp') {
                  <div class="k-field">
                    <label class="k-label" for="an-wa">WhatsApp</label>
                    <input id="an-wa" name="anWa" class="k-input" type="tel" placeholder="3123456789" [ngModel]="announcementActionPhone()" (ngModelChange)="announcementActionPhone.set($event)" />
                  </div>
                } @else {
                  <div class="k-field">
                    <label class="k-label" for="an-url">Enlace</label>
                    <input id="an-url" name="anUrl" class="k-input" type="url" placeholder="https://torneos.ejemplo.com" [ngModel]="announcementActionUrl()" (ngModelChange)="announcementActionUrl.set($event)" />
                  </div>
                }
              </div>
            }
          </section>
        }

          @if (activeTab() === 'staff' && isOwnerOrAdmin()) {
          <app-club-staff-manager
            [staffList]="staffList()"
            (saveStaff)="handleCreateStaff($event)"
            (deleteStaff)="handleDeleteStaff($event)"
          />
        }

          @if (activeTab() === 'stats' && isOwnerOrAdmin()) {
          <app-club-stats-view
            [clubId]="clubId()"
            [courts]="courts()"
            [occupancyPct]="occupancyPct()"
            [totalRevenueCents]="totalRevenueCents()"
            [totalBookings]="activeBookingsCount()"
          />
        }

          @if (activeTab() === 'location' && isOwnerOrAdmin()) {
          <app-club-location-manager
            [clubId]="clubId()"
            [clubName]="clubName()"
            [initialAddress]="clubInfo()?.address"
            [initialPhone]="clubInfo()?.phone"
            (clubUpdated)="onClubUpdated($event)"
          />
        }
        </main>
      </div>

      <!-- Barra inferior (celular) -->
      <nav class="k-tabbar fixed inset-x-0 bottom-0 z-30 lg:hidden" aria-label="Navegación del panel">
        <a href="#agenda" [attr.aria-current]="activeTab() === 'timeline' ? 'page' : null" (click)="selectTab('timeline', $event)">
          <k-icon name="calendar" [size]="24" /> Agenda
        </a>
        <a href="#nueva" (click)="openNewFromNav($event)"><k-icon name="plus" [size]="24" /> Nueva</a>
        <a href="#avisos" (click)="openNoticesFromNav($event)">
          <span class="relative inline-flex">
            <k-icon name="bell" [size]="24" />
            @if (unreadNotifsCount() > 0) {
              <span class="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[11px] font-bold leading-none text-on-brand">{{ unreadNotifsCount() > 99 ? '99+' : unreadNotifsCount() }}</span>
            }
          </span>
          Avisos
        </a>
        <a href="#mas" [attr.aria-current]="activeTab() !== 'timeline' ? 'page' : null" (click)="openMoreFromNav($event)"><k-icon name="menu" [size]="24" /> Más</a>
      </nav>
    </div>

    <ng-template #bell>
      <button type="button" class="k-btn k-btn--secondary k-btn--icon relative" aria-label="Avisos de reservas" (click)="toggleNotificationsPanel()">
        <k-icon name="bell" />
        @if (unreadNotifsCount() > 0) {
          <span class="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1 text-caption font-bold leading-none text-on-brand">{{ unreadNotifsCount() > 99 ? '99+' : unreadNotifsCount() }}</span>
        }
      </button>
    </ng-template>

    <!-- Aviso de reserva nueva -->
    @if (newBookingAlert(); as alert) {
      <div class="k-toast fixed right-4 top-4 z-[60] max-w-sm" role="status">
        <k-icon name="bell" />
        <div class="min-w-0">
          <p class="m-0 text-label font-semibold">Nueva reserva</p>
          <p class="m-0 truncate">{{ alert.customerName }} · {{ alert.timeStr }}{{ alert.courtName ? ' · ' + alert.courtName : '' }}</p>
        </div>
        <button type="button" class="k-btn k-btn--ghost k-btn--icon text-surface-raised" aria-label="Cerrar aviso" (click)="newBookingAlert.set(null)"><k-icon name="close" [size]="18" /></button>
      </div>
    }

    <!-- ===================== DETALLE DE LA RESERVA (P02) ===================== -->
    @if (selectedBooking(); as b) {
      <k-drawer title="Reserva" (closed)="closeBookingDetails()">
        @if (errorMessage(); as msg) {
          <p class="k-alert k-alert--danger mb-3 mt-0" role="alert"><k-icon name="circle-alert" /> <span>{{ msg }}</span></p>
        }

        <div class="flex flex-wrap gap-2">
          <k-status-tag [status]="statusTagOf(b.status)" [label]="b.status === 'expired' ? 'Expirada' : null" />
          @if (payTagOf(b); as pay) { <k-status-tag [status]="pay" /> }
        </div>

        @if (!isEditingBooking()) {
          <h3 class="mb-0 mt-3 text-title font-bold">{{ b.customer_name }}</h3>
          <p class="m-0 text-body text-ink-muted">{{ b.customer_phone }}{{ b.customer_email ? ' · ' + b.customer_email : '' }}</p>

          @if (b.customer_phone) {
            <div class="mt-3 grid gap-2" [class]="b.status === 'confirmed' ? 'grid-cols-2' : 'grid-cols-1'">
              <button type="button" class="k-btn k-btn--secondary" (click)="openWhatsAppChat(b)"><k-icon name="message" /> Escribir por WhatsApp</button>
              @if (b.status === 'confirmed') {
                <button type="button" class="k-btn k-btn--secondary" (click)="openWhatsAppConfirmBooking(b)"><k-icon name="check-check" /> Confirmar asistencia</button>
              }
            </div>
          }

          <dl class="m-0 mt-3 lg:mt-4">
            @for (row of detailRows(b); track row.label) {
              <div class="flex items-center justify-between gap-3 lg:gap-4 border-b border-line-subtle py-2.5">
                <dt class="text-body text-ink-muted">{{ row.label }}</dt>
                <dd class="m-0 flex items-center gap-1.5 text-right text-body-strong" [class]="row.big ? 'k-num font-display text-display-md' : ''">
                  @if (row.icon) { <k-icon [name]="row.icon" [size]="18" /> }
                  {{ row.value }}
                </dd>
              </div>
            }
          </dl>

          @if (b.status === 'cancelled' && b.cancellation_reason) {
            <p class="k-alert k-alert--danger mt-3"><k-icon name="info" /> <span>Motivo de la cancelación: {{ b.cancellation_reason }}</span></p>
          }

          <div class="mt-3 lg:mt-4 flex flex-col gap-2">
            @if (b.status === 'confirmed' || b.status === 'completed') {
              <button type="button" class="k-btn k-btn--brand k-btn--lg w-full" [disabled]="isUpdatingPaymentStatus()" (click)="togglePaymentStatus(b)">
                <k-icon name="circle-check" />
                {{ isUpdatingPaymentStatus() ? 'Guardando…' : b.payment_status === 'paid' ? 'Marcar pago pendiente' : 'Marcar pagada' }}
              </button>
            }
            @if (b.status === 'confirmed') {
              <div class="grid grid-cols-2 gap-2">
                <button type="button" class="k-btn k-btn--secondary" (click)="updateStatus('completed')"><k-icon name="check-check" /> Completada y pagada</button>
                <button type="button" class="k-btn k-btn--secondary" (click)="updateStatus('no_show')"><k-icon name="circle-slash" /> No asistió</button>
              </div>
            }
            @if (b.status === 'confirmed' || b.status === 'completed' || b.status === 'no_show') {
              <div class="grid gap-2" [class]="b.status === 'confirmed' ? 'grid-cols-2' : 'grid-cols-1'">
                <button type="button" class="k-btn k-btn--secondary" (click)="startEditingBooking()"><k-icon name="pencil" /> Editar</button>
                @if (b.status === 'confirmed') {
                  <button type="button" class="k-btn k-btn--danger" (click)="confirmingCancelBooking.set(true)"><k-icon name="circle-x" /> Cancelar</button>
                }
              </div>
            }
            @if (b.status === 'held') {
              <p class="k-alert k-alert--info m-0"><k-icon name="hourglass" /> <span>El cliente apartó esta cancha y aún no completa sus datos.</span></p>
              <button type="button" class="k-btn k-btn--danger" (click)="confirmingCancelBooking.set(true)"><k-icon name="circle-x" /> Cancelar</button>
            }
          </div>

          @if (isOwnerOrAdmin()) {
            <div class="mt-3 lg:mt-4 flex flex-col items-center gap-1 text-center">
              <button type="button" class="k-btn k-btn--ghost text-cancelada-fg" (click)="confirmingDeleteBooking.set(true)"><k-icon name="trash" /> Eliminar reserva</button>
              <p class="m-0 text-caption text-ink-muted">Eliminar borra el registro; solo administradores.</p>
            </div>
          }
        } @else {
          <form id="editar-reserva" class="mt-3 lg:mt-4 flex flex-col gap-3 lg:gap-4" (ngSubmit)="saveBookingEdits()">
            <p class="k-alert k-alert--info m-0"><k-icon name="info" /> <span>Corrige los datos del cliente o el valor si hubo un error.</span></p>
            <div class="k-field">
              <label class="k-label" for="ed-nombre">Nombre del cliente</label>
              <input id="ed-nombre" name="edNombre" class="k-input" type="text" required [(ngModel)]="editBookingCustomerName" />
            </div>
            <div class="k-field">
              <label class="k-label" for="ed-celular">Celular</label>
              <input id="ed-celular" name="edCelular" class="k-input" type="tel" required placeholder="+57 300 123 4567" [(ngModel)]="editBookingCustomerPhone" />
            </div>
            <div class="k-field">
              <label class="k-label" for="ed-correo">Correo (opcional)</label>
              <input id="ed-correo" name="edCorreo" class="k-input" type="email" [(ngModel)]="editBookingCustomerEmail" />
            </div>
            <div class="k-field">
              <label class="k-label" for="ed-valor">Valor</label>
              <div class="k-input flex items-center gap-2 text-ink-muted focus-within:outline-3 focus-within:outline-brand-600">
                $ <input id="ed-valor" name="edValor" class="min-w-0 flex-1 bg-transparent text-ink outline-none" type="number" min="0" step="1000" required [(ngModel)]="editBookingPricePesos" />
              </div>
            </div>
            <div class="k-field">
              <span class="k-label">Pago</span>
              <div class="k-seg" role="group" aria-label="Estado del pago">
                <button type="button" [attr.aria-selected]="editBookingPaymentStatus === 'pending'" (click)="editBookingPaymentStatus = 'pending'">Pendiente</button>
                <button type="button" [attr.aria-selected]="editBookingPaymentStatus === 'paid'" (click)="editBookingPaymentStatus = 'paid'">Pagado</button>
              </div>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <button type="button" class="k-btn k-btn--secondary" (click)="cancelEditingBooking()">Cancelar</button>
              <button type="submit" class="k-btn k-btn--primary" [disabled]="isSavingBookingEdits()">{{ isSavingBookingEdits() ? 'Guardando…' : 'Guardar cambios' }}</button>
            </div>
          </form>
        }
      </k-drawer>
    }

    @if (confirmingCancelBooking() && selectedBooking(); as b) {
      <k-modal title="¿Cancelar esta reserva?" icon="circle-x" tone="danger" (closed)="confirmingCancelBooking.set(false)">
        La cancha de {{ b.customer_name }} queda libre de inmediato para otra persona.
        <div class="k-field mt-3 text-left">
          <label class="k-label" for="motivo">Motivo (opcional)</label>
          <input id="motivo" name="motivo" class="k-input" type="text" placeholder="Ej: lo pidió el cliente por teléfono" [(ngModel)]="adminCancelReason" />
        </div>
        <button actions type="button" class="k-btn k-btn--secondary" (click)="confirmingCancelBooking.set(false)">No, mantenerla</button>
        <button actions type="button" class="k-btn k-btn--danger" [disabled]="isUpdatingBookingStatus()" (click)="confirmCancelBooking()">{{ isUpdatingBookingStatus() ? 'Cancelando…' : 'Sí, cancelar' }}</button>
      </k-modal>
    }

    @if (confirmingDeleteBooking() && selectedBooking(); as b) {
      <k-modal title="¿Eliminar esta reserva?" icon="trash" tone="danger" (closed)="confirmingDeleteBooking.set(false)">
        Se borra el registro de {{ b.customer_name }} ({{ b.code }}) y no se puede recuperar. Úsalo solo si la creaste por error.
        <button actions type="button" class="k-btn k-btn--secondary" (click)="confirmingDeleteBooking.set(false)">No, conservarla</button>
        <button actions type="button" class="k-btn k-btn--danger" [disabled]="isDeletingBooking()" (click)="confirmDeleteBooking()">{{ isDeletingBooking() ? 'Eliminando…' : 'Sí, eliminar' }}</button>
      </k-modal>
    }

    <!-- ===================== NUEVA RESERVA / BLOQUEAR HORARIO (P03) ===================== -->
    @if (showCreateBookingModal() || showCreateBlockModal()) {
      <k-drawer [title]="showCreateBlockModal() ? 'Bloquear horario' : 'Nueva reserva'" [wide]="true" (closed)="closeFormDrawer()">
        <div class="k-seg mb-3 lg:mb-4" role="tablist" aria-label="Qué quieres crear">
          <button type="button" role="tab" [attr.aria-selected]="showCreateBookingModal()" (click)="switchToBooking()">Reserva</button>
          <button type="button" role="tab" [attr.aria-selected]="showCreateBlockModal()" (click)="switchToBlock()">Bloquear horario</button>
        </div>

        @if (errorMessage(); as msg) {
          <p class="k-alert k-alert--danger mb-3 mt-0" role="alert"><k-icon name="circle-alert" /> <span>{{ msg }}</span></p>
        }

        @if (showCreateBookingModal()) {
          <form id="nueva-reserva" class="flex flex-col gap-3 lg:gap-4" (ngSubmit)="submitManualBooking()">
            @if (activeCourts().length > 1) {
              <div class="k-field">
                <label class="k-label" for="nr-cancha">Cancha</label>
                <select id="nr-cancha" name="nrCancha" class="k-input" [(ngModel)]="modalCourtId" (ngModelChange)="onDurationChange()">
                  @for (c of activeCourts(); track c.id) {
                    <option [value]="c.id">{{ courtOptionLabel(c) }}</option>
                  }
                </select>
              </div>
            }

            <div class="grid grid-cols-2 gap-3">
              <div class="k-field">
                <label class="k-label" for="nr-dia">Día</label>
                <input id="nr-dia" name="nrDia" class="k-input" type="date" required [(ngModel)]="modalDate" />
              </div>
              <div class="k-field">
                <label class="k-label" for="nr-hora">Hora</label>
                <select id="nr-hora" name="nrHora" class="k-input" [(ngModel)]="modalTime" (ngModelChange)="onDurationChange()">
                  @for (o of modalHourOptions(); track o.value) {
                    <option [value]="o.value">{{ o.label }}</option>
                  }
                </select>
              </div>
            </div>

            @if (bookingDurationOptions().length > 1) {
              <div class="k-field">
                <span class="k-label">Duración</span>
                <div class="k-seg" role="group" aria-label="Duración">
                  @for (min of bookingDurationOptions(); track min) {
                    <button type="button" [attr.aria-selected]="+modalDurationMinutes === min" (click)="modalDurationMinutes = min; onDurationChange()">{{ durationText(min) }}</button>
                  }
                </div>
              </div>
            }

            @if (modalAvailability(); as av) {
              <p class="k-alert m-0" [class]="av.ok ? 'k-alert--success' : 'k-alert--danger'" role="status">
                <k-icon [name]="av.ok ? 'circle-check' : 'circle-alert'" /> <span>{{ av.text }}</span>
              </p>
            }

            <div class="k-field">
              <label class="k-label" for="nr-nombre">Nombre del cliente</label>
              <input id="nr-nombre" name="nrNombre" class="k-input" type="text" required autocomplete="off" placeholder="Ej: Felipe Arango" [(ngModel)]="modalCustomerName" />
            </div>

            <div class="flex flex-col gap-3 lg:gap-4">
              <div class="k-field">
                <label class="k-label" for="nr-celular">Celular</label>
                <div class="flex gap-2">
                  <select class="k-input w-24 shrink-0" name="nrDial" aria-label="Indicativo del país" [(ngModel)]="modalCustomerDialCode">
                    @for (c of countryCodes; track c.code) {
                      <option [value]="c.dial_code">{{ c.code }} {{ c.dial_code }}</option>
                    }
                  </select>
                  <input id="nr-celular" name="nrCelular" class="k-input min-w-0 flex-1" type="tel" inputmode="tel" required placeholder="310 555 0199" [(ngModel)]="modalCustomerPhone" />
                </div>
              </div>
              <div class="k-field">
                <label class="k-label" for="nr-correo">Correo (opcional)</label>
                <input id="nr-correo" name="nrCorreo" class="k-input" type="email" placeholder="correo@ejemplo.com" [(ngModel)]="modalCustomerEmail" />
              </div>
            </div>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div class="k-field">
                <label class="k-label" for="nr-valor">Valor</label>
                <div class="k-input flex items-center gap-2 text-ink-muted focus-within:outline-3 focus-within:outline-brand-600">
                  $ <input id="nr-valor" name="nrValor" class="min-w-0 flex-1 bg-transparent text-ink outline-none" type="number" min="0" step="1000" required [(ngModel)]="modalPricePesos" />
                </div>
                <span class="k-help">Según la tarifa de la cancha</span>
              </div>
              <div class="k-field">
                <span class="k-label">Pago</span>
                <div class="k-seg" role="group" aria-label="Estado del pago">
                  <button type="button" [attr.aria-selected]="modalPaymentStatus === 'pending'" (click)="modalPaymentStatus = 'pending'">Pendiente</button>
                  <button type="button" [attr.aria-selected]="modalPaymentStatus === 'paid'" (click)="modalPaymentStatus = 'paid'">Pagado</button>
                </div>
                <span class="k-help">Origen: {{ isOwnerOrAdmin() ? 'administrador' : 'mostrador' }}</span>
              </div>
            </div>
          </form>
        } @else {
          <form id="nuevo-bloqueo" class="flex flex-col gap-3 lg:gap-4" (ngSubmit)="submitBlock()">
            <p class="k-alert k-alert--info m-0"><k-icon name="info" /> <span>El horario bloqueado no se puede reservar ni en la web ni en el mostrador.</span></p>
            <div class="k-field">
              <label class="k-label" for="bl-cancha">Cancha</label>
              <select id="bl-cancha" name="blCancha" class="k-input" [(ngModel)]="blockModalCourtId">
                <option value="">Todas las canchas</option>
                @for (c of activeCourts(); track c.id) {
                  <option [value]="c.id">{{ courtOptionLabel(c) }}</option>
                }
              </select>
            </div>
            <div class="k-field">
              <span class="k-label" id="bl-tipo-etq">Motivo</span>
              <div class="grid grid-cols-2 gap-2" role="radiogroup" aria-labelledby="bl-tipo-etq">
                @for (k of blockKinds; track k.id) {
                  @let on = blockModalKind === k.id;
                  <button
                    type="button"
                    role="radio"
                    class="flex min-h-11 items-center gap-2 rounded-lg border-2 px-3 py-2 text-left text-body-strong"
                    [class]="on ? 'border-brand-600 bg-brand-50' : 'border-line bg-surface-raised'"
                    [attr.aria-checked]="on"
                    (click)="blockModalKind = k.id"
                  >
                    <k-icon [name]="k.icon" [size]="20" />
                    <span class="min-w-0 flex-1 leading-tight">{{ k.label }}</span>
                    @if (on) { <k-icon name="check" [size]="16" [strokeWidth]="3" /> }
                  </button>
                }
              </div>
            </div>
            <div class="k-field">
              <label class="k-label" for="bl-desc">Descripción (opcional)</label>
              <input id="bl-desc" name="blDesc" class="k-input" type="text" placeholder="Ej: Torneo apertura / Cambio de iluminación" [(ngModel)]="blockModalReason" />
            </div>
            <div class="k-field">
              <label class="k-label" for="bl-dia">Día</label>
              <input id="bl-dia" name="blDia" class="k-input" type="date" required [(ngModel)]="blockModalDate" />
            </div>
            <label class="flex min-h-10 lg:min-h-11 items-center gap-3 text-body">
              <input class="size-5 accent-brand-600" type="checkbox" name="blTodo" [(ngModel)]="blockModalWholeDay" /> Bloquear todo el día
            </label>
            @if (!blockModalWholeDay) {
              <div class="grid grid-cols-2 gap-3">
                <div class="k-field">
                  <label class="k-label" for="bl-ini">Desde</label>
                  <input id="bl-ini" name="blIni" class="k-input" type="time" required [(ngModel)]="blockModalStartTime" />
                </div>
                <div class="k-field">
                  <label class="k-label" for="bl-fin">Hasta</label>
                  <input id="bl-fin" name="blFin" class="k-input" type="time" required [(ngModel)]="blockModalEndTime" />
                </div>
              </div>
            }
          </form>
        }

        <div footer class="flex justify-end gap-2">
          <button type="button" class="k-btn k-btn--secondary" (click)="closeFormDrawer()">Cancelar</button>
          @if (showCreateBookingModal()) {
            <button type="submit" form="nueva-reserva" class="k-btn k-btn--primary" [disabled]="isSubmitting() || modalAvailability()?.ok === false">
              <k-icon name="check" /> {{ isSubmitting() ? 'Creando…' : 'Crear reserva' }}
            </button>
          } @else {
            <button type="submit" form="nuevo-bloqueo" class="k-btn k-btn--primary" [disabled]="isSubmittingBlock()">
              <k-icon name="lock" /> {{ isSubmittingBlock() ? 'Bloqueando…' : 'Bloquear horario' }}
            </button>
          }
        </div>
      </k-drawer>
    }

    <!-- Detalle de un bloqueo -->
    @if (selectedBlock(); as block) {
      <k-modal [title]="getBlockKindLabel(block.kind)" [icon]="blockKindIcon(block.kind)" (closed)="selectedBlock.set(null)">
        <p class="m-0">{{ block.reason || 'Horario bloqueado' }}</p>
        <p class="mb-0 mt-2 text-body-strong text-ink">{{ getCourtNameById(block.court_id) }}</p>
        <p class="m-0">{{ formatBlockPeriod(block) }}</p>
        <p class="mb-0 mt-2">Los clientes no pueden reservar en este horario, ni en la web ni en el mostrador.</p>
        <button actions type="button" class="k-btn k-btn--secondary" (click)="selectedBlock.set(null)">Cerrar</button>
        <button actions type="button" class="k-btn k-btn--primary" (click)="handleDeleteBlock(block.id)">Desbloquear</button>
      </k-modal>
    }

    <!-- Avisos de reservas -->
    @if (showNotificationsPanel()) {
      <k-drawer title="Avisos" (closed)="showNotificationsPanel.set(false)">
        <div class="k-seg mb-3 lg:mb-4" role="tablist" aria-label="Tipo de aviso">
          <button type="button" role="tab" [attr.aria-selected]="notifFilter() === 'web'" (click)="notifFilter.set('web')">Web ({{ webNotifsCount() }})</button>
          <button type="button" role="tab" [attr.aria-selected]="notifFilter() === 'internal'" (click)="notifFilter.set('internal')">Internas ({{ internalNotifsCount() }})</button>
          <button type="button" role="tab" [attr.aria-selected]="notifFilter() === 'all'" (click)="notifFilter.set('all')">Todas</button>
        </div>
        @if (filteredNotifications().length === 0) {
          <div class="flex flex-col items-center gap-3 py-4 lg:py-10 text-center">
            <span class="flex size-14 items-center justify-center rounded-full bg-surface-sunken text-ink-muted"><k-icon name="bell" [size]="28" /></span>
            <p class="m-0 max-w-[260px] text-body text-ink-muted">Cuando llegue una reserva nueva, la ves aquí.</p>
          </div>
        } @else {
          <ul class="m-0 flex list-none flex-col gap-2 p-0">
            @for (n of filteredNotifications(); track n.id) {
              <li>
                <button type="button" class="flex w-full items-start gap-3 rounded-lg border p-3 text-left" [class]="n.read ? 'border-line bg-surface-raised' : 'border-brand-600 bg-brand-50'" (click)="handleNotificationClick(n)">
                  <k-icon [name]="n.origin === 'public' || n.type === 'booking_public' ? 'globe' : n.origin === 'admin' ? 'user' : n.type === 'booking_cancelled' ? 'circle-x' : 'store'" />
                  <span class="min-w-0 flex-1">
                    <span class="flex items-center justify-between gap-2 text-body-strong">{{ n.title }} @if (!n.read) { <span class="text-caption font-semibold text-brand-600">Nuevo</span> }</span>
                    <span class="block text-body text-ink-muted">{{ n.message }}</span>
                    <span class="block text-caption text-ink-muted">{{ formatNotifTimeAgo(n.timestamp) }}{{ n.courtName ? ' · ' + n.courtName : '' }}{{ n.timeStr ? ' · ' + n.timeStr : '' }}</span>
                  </span>
                </button>
              </li>
            }
          </ul>
        }
        <div footer class="flex justify-between gap-2">
          <button type="button" class="k-btn k-btn--ghost" [disabled]="notifications().length === 0" (click)="clearAllNotifications()">Limpiar historial</button>
          <button type="button" class="k-btn k-btn--secondary" [disabled]="unreadNotifsCount() === 0" (click)="markAllNotificationsRead()">Marcar leídos</button>
        </div>
      </k-drawer>
    }

    <!-- Más secciones (celular) -->
    @if (showMoreSheet()) {
      <k-drawer title="Más" (closed)="showMoreSheet.set(false)">
        <ul class="m-0 flex list-none flex-col gap-2 p-0">
          @for (item of navItems(); track item.tab) {
            @if (item.tab !== 'timeline') {
              <li>
                <button type="button" class="k-btn k-btn--secondary w-full justify-start" (click)="goTab(item.tab)"><k-icon [name]="item.icon" /> {{ item.label }}</button>
              </li>
            }
          }
          <li><button type="button" class="k-btn k-btn--secondary w-full justify-start" (click)="showMoreSheet.set(false); openShareModal()"><k-icon name="share" /> Compartir el portal de reservas</button></li>
          <li><button type="button" class="k-btn k-btn--danger w-full justify-start" (click)="logout()"><k-icon name="log-out" /> Cerrar sesión</button></li>
        </ul>
      </k-drawer>
    }

    <!-- Compartir el portal -->
    @if (showShareModal()) {
      <k-modal title="Comparte tu portal de reservas" icon="share" (closed)="closeShareModal()">
        Tus jugadores reservan desde este enlace, sin instalar nada ni crear cuenta.
        @if (!isPublished()) {
          <p class="k-alert k-alert--warning mb-0 mt-3"><k-icon name="warning" /> <span>Tu club aún no está publicado. Pídele al equipo de Kancha que lo active.</span></p>
        }
        <div class="k-field mt-3 text-left">
          <label class="k-label" for="enlace">Enlace de reserva</label>
          <input id="enlace" class="k-input" type="text" readonly [value]="publicPortalUrl()" (focus)="$any($event.target).select()" />
        </div>
        <div class="mt-3 flex flex-col gap-2">
          <button type="button" class="k-btn k-btn--secondary w-full" (click)="copyPublicLink()"><k-icon name="copy" /> {{ hasCopiedLink() ? 'Enlace copiado' : 'Copiar enlace' }}</button>
          <button type="button" class="k-btn k-btn--secondary w-full" (click)="copyFullMessage()"><k-icon name="copy" /> {{ hasCopiedMessage() ? 'Mensaje copiado' : 'Copiar mensaje para clientes' }}</button>
          <button type="button" class="k-btn k-btn--primary w-full" (click)="shareViaWhatsapp()"><k-icon name="message" /> Compartir por WhatsApp</button>
          <button type="button" class="k-btn k-btn--ghost w-full" (click)="openPublicPortal()"><k-icon name="globe" /> Ver el portal como lo ve un jugador</button>
        </div>
        <button actions type="button" class="k-btn k-btn--secondary" (click)="closeShareModal()">Cerrar</button>
      </k-modal>
    }
`
})
export class ClubDashboardComponent implements OnInit, OnDestroy {
  readonly authStore = inject(AuthStore);
  private readonly adminService = inject(ClubAdminService);
  private readonly router = inject(Router);

  private sseConnection: EventSource | null = null;

  // Active Tab
  readonly activeTab = signal<AdminDashboardTab>('timeline');

  // Selected date signal (format "YYYY-MM-DD" in Colombia/Club timezone)
  readonly currentDate = signal<string>(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Bogota',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date())
  );

  // Data signals
  readonly courts = signal<AdminCourt[]>([]);
  readonly bookings = signal<AdminBooking[]>([]);
  readonly blocks = signal<AdminBlock[]>([]);
  readonly staffList = signal<ClubStaffMember[]>([]);
  readonly layoutData = signal<ClubLayout | null>(null);
  readonly businessHours = signal<BusinessHoursAdminResponse[]>([]);
  readonly isSavingHours = signal<boolean>(false);

  // Rental Durations & Booking Settings
  readonly isSavingSettings = signal<boolean>(false);
  readonly settingsAllowedDurations = signal<number[]>([60]);
  readonly settingsDefaultDuration = signal<number>(60);
  readonly settingsSlotStep = signal<number | null>(null);
  readonly settingsCourtSelectionMode = signal<'manual' | 'by_category'>('manual');

  // Club Publicity / Announcement
  readonly announcementActive = signal<boolean>(false);
  readonly announcementTitle = signal<string>('');
  readonly announcementTag = signal<string>('Campeonato');
  readonly announcementDescription = signal<string>('');
  readonly announcementImageUrl = signal<string>('');
  readonly announcementActionType = signal<'whatsapp' | 'link' | 'none'>('whatsapp');
  readonly announcementActionLabel = signal<string>('Hablar con el Encargado');
  readonly announcementActionPhone = signal<string>('');
  readonly announcementActionUrl = signal<string>('');

  readonly allDurationChoices = [
    { minutes: 30, label: '30 min', sub: 'Media hora' },
    { minutes: 60, label: '60 min', sub: '1 hora (Estándar)' },
    { minutes: 90, label: '90 min', sub: '1.5 horas (Pádel / Tenis)' },
    { minutes: 120, label: '120 min', sub: '2 horas (Partidos largos)' },
    { minutes: 180, label: '180 min', sub: '3 horas (Torneos / Eventos)' }
  ];

  readonly selectedBooking = signal<AdminBooking | null>(null);
  readonly selectedBlock = signal<AdminBlock | null>(null);
  readonly confirmingCancelBooking = signal<boolean>(false);
  readonly confirmingDeleteBooking = signal<boolean>(false);
  readonly isUpdatingBookingStatus = signal<boolean>(false);
  readonly isUpdatingPaymentStatus = signal<boolean>(false);
  readonly isDeletingBooking = signal<boolean>(false);
  readonly isEditingBooking = signal<boolean>(false);
  readonly isSavingBookingEdits = signal<boolean>(false);
  adminCancelReason = '';
  editBookingCustomerName = '';
  editBookingCustomerPhone = '';
  editBookingCustomerEmail = '';
  editBookingPricePesos = 0;
  editBookingPaymentStatus: 'paid' | 'pending' = 'pending';

  // Notification Center Service (Facebook-style)
  private readonly notifService = inject(ClubNotificationService);
  readonly notifications = this.notifService.notifications;
  readonly unreadNotifsCount = this.notifService.unreadCount;
  readonly unreadWebNotifsCount = this.notifService.unreadWebCount;
  readonly showNotificationsPanel = signal<boolean>(false);
  readonly notifFilter = signal<'web' | 'internal' | 'all'>('web');

  readonly webNotifsCount = computed(() =>
    this.notifications().filter((n) => n.origin === 'public' || n.type === 'booking_public').length
  );
  readonly internalNotifsCount = computed(() =>
    this.notifications().filter((n) => n.origin === 'admin' || n.origin === 'staff' || (n.type !== 'booking_public' && n.origin !== 'public')).length
  );

  readonly filteredNotifications = computed(() => {
    const filter = this.notifFilter();
    const list = this.notifications();
    if (filter === 'web') {
      return list.filter((n) => n.origin === 'public' || n.type === 'booking_public');
    }
    if (filter === 'internal') {
      return list.filter((n) => n.origin === 'admin' || n.origin === 'staff' || (n.type !== 'booking_public' && n.origin !== 'public'));
    }
    return list;
  });

  private locallyCreatedBookingIds = new Set<string>();

  // Live Background Sync Signals & State
  readonly isSyncing = signal<boolean>(false);
  readonly newBookingAlert = signal<{ customerName: string; timeStr: string; courtName?: string } | null>(null);
  private syncTimer: any = null;
  private visibilityHandler: any = null;
  readonly showCreateBookingModal = signal<boolean>(false);
  readonly showCreateBlockModal = signal<boolean>(false);
  readonly showShareModal = signal<boolean>(false);
  readonly hasCopiedLink = signal<boolean>(false);
  readonly hasCopiedMessage = signal<boolean>(false);
  readonly clubInfo = signal<ClubDashboardInfo | null>(null);
  readonly isSubmitting = signal<boolean>(false);
  readonly isSubmittingBlock = signal<boolean>(false);
  readonly isSavingLayout = signal<boolean>(false);
  readonly feedbackMessage = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);

  readonly countryCodes = COUNTRY_DIAL_CODES;
  readonly durationText = durationLabel;
  @ViewChild(ClubBusinessHoursManagerComponent) private hoursManager?: ClubBusinessHoursManagerComponent;

  private readonly baseAnnouncementTags = ['Campeonato', 'Torneo Relámpago', 'Promoción', 'Aviso Importante', 'Evento'];
  /** Etiquetas del anuncio; si el club guardó otra, se conserva. */
  announcementTags(): string[] {
    const current = this.announcementTag();
    return !current || this.baseAnnouncementTags.includes(current) ? this.baseAnnouncementTags : [...this.baseAnnouncementTags, current];
  }

  /** Un solo botón: guarda los horarios con cambios y las duraciones/turnos/cancha. */
  saveHoursAndSettings(): void {
    if (this.hoursManager?.hasPendingChanges()) this.hoursManager.saveHours();
    this.handleSaveSettings();
  }
  modalCustomerEmail = '';
  readonly showMoreSheet = signal<boolean>(false);

  private readonly allNav: { tab: AdminDashboardTab; label: string; icon: IconName; admin: boolean }[] = [
    { tab: 'timeline', label: 'Agenda', icon: 'calendar', admin: false },
    { tab: 'courts', label: 'Canchas', icon: 'land-plot', admin: true },
    { tab: 'layout', label: 'Plano', icon: 'layout-grid', admin: true },
    { tab: 'hours', label: 'Horarios', icon: 'clock', admin: true },
    { tab: 'announcements', label: 'Anuncios', icon: 'megaphone', admin: true },
    { tab: 'staff', label: 'Personal', icon: 'users', admin: true },
    { tab: 'stats', label: 'Estadísticas', icon: 'chart-column', admin: true },
    { tab: 'location', label: 'Mi club', icon: 'pin', admin: true }
  ];
  readonly navItems = computed(() => this.allNav.filter((item) => !item.admin || this.isOwnerOrAdmin()));
  readonly sectionTitle = computed(() => this.allNav.find((item) => item.tab === this.activeTab())?.label ?? 'Panel');
  readonly clubInitials = computed(() => initials(this.clubName()));
  readonly activeCourts = computed(() => this.courts().filter((c) => c.is_active));
  readonly bookingDurationOptions = computed(() => {
    const allowed = this.settingsAllowedDurations();
    return allowed.length > 0 ? allowed : [60];
  });

  // Modal form bindings
  modalCourtId = '';
  modalDate = '';
  modalTime = '14:00';
  modalDurationMinutes = 60;
  modalCustomerName = '';
  modalCustomerDialCode = DEFAULT_DIAL_CODE;
  modalCustomerPhone = '';
  modalPricePesos = 80000;
  modalPaymentStatus: 'paid' | 'pending' = 'pending';

  // Block modal form bindings
  blockModalCourtId = '';
  blockModalKind = 'maintenance';
  blockModalReason = '';
  blockModalDate = '';
  blockModalStartTime = '08:00';
  blockModalEndTime = '12:00';
  blockModalWholeDay = false;

  readonly blockKinds = BLOCK_KINDS;

  // Permissions & Role Checks
  readonly isOwnerOrAdmin = computed(() => {
    if (this.authStore.isSuperadmin()) return true;
    const role = this.authStore.currentUser()?.memberships?.[0]?.role;
    return role === 'admin' || role === 'owner';
  });

  readonly clubId = computed(() => this.getActiveClubId() || this.clubInfo()?.club_id || '');
  readonly clubSlug = computed(() => this.clubInfo()?.slug || 'club-alpha');
  readonly clubName = computed(() => this.clubInfo()?.club_name || 'Club Deportivo');
  readonly isPublished = computed(() => this.clubInfo()?.is_published ?? true);
  readonly publicPortalUrl = computed(() => {
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/c/${this.clubSlug()}`;
    }
    return `https://canchariane.com/c/${this.clubSlug()}`;
  });

  readonly formattedDateDisplay = computed(() => {
    const [year, month, day] = this.currentDate().split('-').map(Number);
    const d = new Date(year, month - 1, day);
    return d.toLocaleDateString('es-ES', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });
  });

  readonly todayBookings = computed(() => {
    const cur = this.currentDate();
    if (!cur) return [];
    const dayStart = new Date(`${cur}T00:00:00-05:00`).getTime();
    const dayEnd = new Date(`${cur}T23:59:59-05:00`).getTime();
    return this.bookings().filter((b) => {
      const bStart = new Date(b.period_start).getTime();
      const bEnd = new Date(b.period_end).getTime();
      return dayStart < bEnd && dayEnd > bStart && (b.status === 'confirmed' || b.status === 'completed');
    });
  });

  readonly activeBookingsCount = computed(() => {
    return this.todayBookings().length;
  });

  readonly totalRevenueCents = computed(() => {
    return this.todayBookings()
      .reduce((acc, b) => acc + (b.price_cents || 0), 0);
  });

  readonly totalPaidRevenueCents = computed(() => {
    return this.todayBookings()
      .filter((b) => b.payment_status === 'paid')
      .reduce((acc, b) => acc + (b.price_cents || 0), 0);
  });

  readonly totalPendingRevenueCents = computed(() => {
    return this.todayBookings()
      .filter((b) => b.payment_status !== 'paid')
      .reduce((acc, b) => acc + (b.price_cents || 0), 0);
  });

  readonly occupancyPct = computed(() => {
    const totalSlots = this.courts().length * 16;
    if (totalSlots === 0) return 0;
    const confirmed = this.activeBookingsCount();
    return Math.min(Math.round((confirmed / totalSlots) * 100), 100);
  });

  extractErrorMessage(err: any): string {
    if (!err) return 'Ocurrió un error inesperado';
    if (typeof err === 'string') return err;
    const detail = err.error?.detail ?? err.error?.message ?? err.message;
    if (Array.isArray(detail)) {
      return detail
        .map((d: any) => {
          const loc = Array.isArray(d.loc)
            ? d.loc.filter((l: any) => l !== 'body').join('.')
            : '';
          const msg = d.msg || 'Dato inválido';
          return loc ? `${loc}: ${msg}` : msg;
        })
        .join(' | ');
    }
    if (typeof detail === 'object' && detail !== null) {
      return detail.msg || detail.message || JSON.stringify(detail);
    }
    if (typeof detail === 'string') return detail;
    return 'Ocurrió un error al procesar la solicitud.';
  }

  ngOnInit(): void {
    const clubId = this.getActiveClubId();
    if (clubId) {
      this.loadAllData(clubId);
      this.notifService.loadNotifications(clubId);
      this.initSse(clubId);
      this.startBackgroundSync();
    }
  }

  ngOnDestroy(): void {
    if (this.sseConnection) {
      this.sseConnection.close();
      this.sseConnection = null;
    }
    this.stopBackgroundSync();
  }

  getActiveClubId(): string | null {
    const active = this.authStore.activeClubId() || this.clubInfo()?.club_id;
    if (active) return active;
    const user = this.authStore.currentUser();
    if (user?.memberships && user.memberships.length > 0) {
      const clubId = user.memberships[0].club_id;
      this.authStore.setActiveClub(clubId);
      return clubId;
    }
    return null;
  }

  loadAllData(clubId: string): void {
    this.loadClubInfo(clubId);
    this.loadCourts(clubId);
    this.loadBookings(clubId);
    this.loadBlocks(clubId);
    this.loadBusinessHours(clubId);
    this.loadClubSettings(clubId);
    if (this.isOwnerOrAdmin()) {
      this.loadLayout(clubId);
      this.loadStaff(clubId);
    }
  }

  loadClubInfo(clubId: string): void {
    this.adminService.getClubInfo(clubId).subscribe({
      next: (info) => this.clubInfo.set(info),
      error: (e) => console.error('Error fetching club info', e)
    });
  }

  loadCourts(clubId: string): void {
    this.adminService.getCourts(clubId).subscribe({
      next: (courts) => {
        this.courts.set(courts);
        if (courts.length > 0 && !this.modalCourtId) {
          this.modalCourtId = courts[0].id;
        }
      },
      error: (e) => console.error('Error fetching courts', e)
    });
  }

  getWeekRange(dateStr: string): { start: string; end: string } {
    const [year, month, day] = dateStr.split('-').map(Number);
    const d = new Date(year, month - 1, day);
    const dayOfWeek = d.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(year, month - 1, day + diffToMonday);
    const sunday = new Date(year, month - 1, day + diffToMonday + 6);

    const fmt = (dt: Date) => {
      const y = dt.getFullYear();
      const m = (dt.getMonth() + 1).toString().padStart(2, '0');
      const da = dt.getDate().toString().padStart(2, '0');
      return `${y}-${m}-${da}`;
    };
    return { start: fmt(monday), end: fmt(sunday) };
  }

  loadBookings(clubId: string): void {
    const { start, end } = this.getWeekRange(this.currentDate());
    this.adminService.getBookings(clubId, start, end).subscribe({
      next: (bookings) => this.bookings.set(bookings),
      error: (e) => {
        console.error('Error loading bookings', e);
        this.bookings.set([]);
      }
    });
    this.loadBlocks(clubId);
  }

  loadBlocks(clubId: string): void {
    this.adminService.getBlocks(clubId).subscribe({
      next: (blocks) => this.blocks.set(blocks),
      error: () => console.error('Error loading blocks')
    });
  }

  loadLayout(clubId: string): void {
    this.adminService.getLayout(clubId).subscribe({
      next: (layout) => this.layoutData.set(layout),
      error: (e) => console.error('Error fetching layout', e)
    });
  }

  loadStaff(clubId: string): void {
    this.adminService.getStaff(clubId).subscribe({
      next: (staff) => this.staffList.set(staff),
      error: (e) => console.error('Error fetching staff', e)
    });
  }

  initSse(clubId: string): void {
    try {
      this.sseConnection = this.adminService.connectSse(clubId);
      this.sseConnection.onmessage = () => {
        this.pollLatestBookings();
      };
    } catch (e) {
      console.warn('SSE not supported or failed to connect', e);
    }
  }

  // --- Real-Time Background Synchronization ---
  startBackgroundSync(): void {
    this.stopBackgroundSync();

    // Sincronización periódica cada 12 segundos
    this.syncTimer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        this.pollLatestBookings();
      }
    }, 12000);

    // Refresco inmediato al desbloquear el celular o volver a la pestaña
    if (typeof document !== 'undefined') {
      this.visibilityHandler = () => {
        if (document.visibilityState === 'visible') {
          this.pollLatestBookings();
        }
      };
      document.addEventListener('visibilitychange', this.visibilityHandler);
    }
  }

  stopBackgroundSync(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
    if (this.visibilityHandler && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
  }

  manualRefresh(): void {
    this.pollLatestBookings(true);
  }

  pollLatestBookings(isManual = false): void {
    const clubId = this.getActiveClubId();
    if (!clubId) return;

    if (isManual) this.isSyncing.set(true);

    const { start, end } = this.getWeekRange(this.currentDate());
    this.adminService.getBookings(clubId, start, end).subscribe({
      next: (incomingBookings) => {
        this.isSyncing.set(false);
        const currentBookings = this.bookings();

        if (currentBookings.length > 0) {
          const currentMap = new Map(currentBookings.map((b) => [b.id, b]));
          const newOnes = incomingBookings.filter((b) => {
            if (this.locallyCreatedBookingIds.has(b.id)) return false;
            if (b.status !== 'confirmed' && b.status !== 'completed') return false;

            const existing = currentMap.get(b.id);
            if (!existing) {
              return true;
            }
            // Existing booking that was previously 'held' and has now been confirmed!
            return existing.status === 'held';
          });

          if (newOnes.length > 0) {
            for (const b of newOnes) {
              const court = this.courts().find((c) => c.id === b.court_id);
              const isPublic = b.origin === 'public';
              const isAdmin = b.origin === 'admin';
              const isStaff = b.origin === 'staff';

              let type: 'booking_public' | 'booking_admin' | 'booking_staff' = 'booking_public';
              let originLabel = 'Portal Web';
              if (isAdmin) {
                type = 'booking_admin';
                originLabel = 'Administrador';
              } else if (isStaff) {
                type = 'booking_staff';
                originLabel = 'Mostrador';
              }

              this.notifService.addNotification({
                bookingId: b.id,
                type,
                title: isPublic ? `¡Nueva reserva web!` : `Reserva (${originLabel})`,
                message: `${b.customer_name} apartó turno en ${court?.name || 'Cancha'}`,
                customerName: b.customer_name,
                courtName: court?.name,
                timeStr: this.formatBookingTime(b),
                origin: b.origin || (isPublic ? 'public' : 'staff')
              });
            }

            const publicNew = newOnes.filter((b) => b.origin === 'public');
            if (publicNew.length > 0) {
              const latest = publicNew[0];
              const court = this.courts().find((c) => c.id === latest.court_id);
              this.triggerNewBookingAlert(latest.customer_name, latest.period_start, court?.name);
            }
          }
        }

        this.bookings.set(incomingBookings);
      },
      error: () => this.isSyncing.set(false)
    });

    this.loadBlocks(clubId);
  }

  triggerNewBookingAlert(customerName: string, startIso: string, courtName?: string): void {
    const timeStr = new Date(startIso).toLocaleTimeString('es-CO', {
      timeZone: 'America/Bogota',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });

    this.newBookingAlert.set({
      customerName,
      timeStr,
      courtName
    });

    this.playNotificationSound();

    setTimeout(() => {
      this.newBookingAlert.set(null);
    }, 7000);
  }

  playNotificationSound(): void {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15);

      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.4);
    } catch {
      // Audio autoplay policy or AudioContext unavailable: ignore gracefully
    }
  }

  // ---------- Navegación del panel ----------
  selectTab(tab: AdminDashboardTab, ev?: Event): void {
    ev?.preventDefault();
    this.activeTab.set(tab);
    this.showMoreSheet.set(false);
    this.showNotificationsPanel.set(false);
  }

  goTab(tab: AdminDashboardTab): void {
    this.activeTab.set(tab);
    this.showMoreSheet.set(false);
  }

  openShareFromNav(ev: Event): void {
    ev.preventDefault();
    this.openShareModal();
  }

  logoutFromNav(ev: Event): void {
    ev.preventDefault();
    this.logout();
  }

  openNewFromNav(ev: Event): void {
    ev.preventDefault();
    this.activeTab.set('timeline');
    this.openNewBookingModal();
  }

  openNoticesFromNav(ev: Event): void {
    ev.preventDefault();
    this.toggleNotificationsPanel();
  }

  openMoreFromNav(ev: Event): void {
    ev.preventDefault();
    this.showMoreSheet.set(true);
  }

  /** Hay un panel lateral abierto: los avisos de error se muestran dentro de él. */
  hasOpenPanel(): boolean {
    return !!(this.selectedBooking() || this.showCreateBookingModal() || this.showCreateBlockModal());
  }

  // ---------- Formulario de nueva reserva ----------
  courtOptionLabel(c: AdminCourt): string {
    return `${courtParts(c.name).title} · ${sportLabel(c.sport)}`;
  }

  /** Ajusta cancha, duración y precio a lo que el club tiene configurado. */
  private prepareBookingForm(): void {
    const active = this.activeCourts();
    if (!active.some((c) => c.id === this.modalCourtId)) this.modalCourtId = active[0]?.id ?? '';
    const allowed = this.bookingDurationOptions();
    const wanted = this.settingsDefaultDuration();
    this.modalDurationMinutes = allowed.includes(wanted) ? wanted : allowed[0];
    this.modalCustomerEmail = '';
    this.onDurationChange();
  }

  modalHourOptions(): { value: string; label: string }[] {
    const date = this.modalDate || this.currentDate();
    const weekday = (parseYmd(date).getDay() + 6) % 7;
    const bh = this.businessHours().find((h) => h.weekday === weekday);
    const step = Math.min(this.settingsSlotStep() ?? 60, 60) || 60;
    let open = 7 * 60;
    let close = 23 * 60;
    if (bh) {
      open = toMinutes(bh.opens_at);
      close = toMinutes(bh.closes_at);
      if (bh.closes_next_day || close <= open) close = 24 * 60;
    }
    const values: string[] = [];
    for (let m = open; m < close; m += step) values.push(fromMinutes(m));
    if (this.modalTime && !values.includes(this.modalTime)) values.push(this.modalTime);
    return values.sort().map((value) => ({ value, label: clockText(value) }));
  }

  /** Avisa si la cancha ya está ocupada o bloqueada a esa hora, con lo que hay cargado en la agenda. */
  modalAvailability(): { ok: boolean; text: string } | null {
    const court = this.courts().find((c) => c.id === this.modalCourtId);
    const date = this.modalDate;
    const time = this.modalTime;
    if (!court || !date || !time) return null;
    const minutes = Number(this.modalDurationMinutes) || 60;
    const start = Date.parse(`${date}T${time}:00-05:00`);
    const end = start + minutes * 60000;
    const name = courtParts(court.name).title;
    const range = timeRange(time, fromMinutes(toMinutes(time) + minutes));

    const booking = this.bookings().find(
      (b) =>
        b.court_id === court.id &&
        b.status !== 'cancelled' &&
        b.status !== 'expired' &&
        start < Date.parse(b.period_end) &&
        end > Date.parse(b.period_start)
    );
    if (booking) return { ok: false, text: `${name} ya tiene una reserva a esa hora (${booking.customer_name}).` };

    const block = this.blocks().find(
      (b) =>
        (!b.court_id || b.court_id === court.id) &&
        start < Date.parse(b.period_end) &&
        end > Date.parse(b.period_start)
    );
    if (block) return { ok: false, text: `${name} está bloqueada a esa hora.` };

    return { ok: true, text: `${name} libre de ${range}` };
  }

  closeFormDrawer(): void {
    this.showCreateBookingModal.set(false);
    this.showCreateBlockModal.set(false);
    this.errorMessage.set(null);
  }

  switchToBlock(): void {
    if (this.showCreateBlockModal()) return;
    const courtId = this.modalCourtId;
    const hourStr = this.modalTime;
    this.showCreateBookingModal.set(false);
    this.errorMessage.set(null);
    this.openNewBlockModal({ courtId, hourStr });
  }

  switchToBooking(): void {
    if (this.showCreateBookingModal()) return;
    this.showCreateBlockModal.set(false);
    this.errorMessage.set(null);
    this.showCreateBookingModal.set(true);
  }

  // ---------- Detalle de la reserva ----------
  statusTagOf(status: string): KStatus {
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

  payTagOf(b: AdminBooking): KStatus | null {
    if (b.status === 'held' || b.status === 'cancelled' || b.status === 'expired') return null;
    return b.payment_status === 'paid' ? 'pagado' : 'pendiente';
  }

  detailRows(b: AdminBooking): { label: string; value: string; icon?: IconName; big?: boolean }[] {
    const start = isoToLocal(b.period_start, 'America/Bogota');
    const end = isoToLocal(b.period_end, 'America/Bogota');
    const created = b.created_at ? isoToLocal(b.created_at, 'America/Bogota') : null;
    const origin =
      b.origin === 'public'
        ? { value: 'Web', icon: 'globe' as IconName }
        : b.origin === 'admin'
          ? { value: 'Admin', icon: 'user' as IconName }
          : { value: 'Mostrador', icon: 'store' as IconName };
    const rows: { label: string; value: string; icon?: IconName; big?: boolean }[] = [
      { label: 'Código', value: b.code },
      { label: 'Cancha', value: courtLabel(b.court_name) },
      { label: 'Día', value: longDate(start.date) },
      { label: 'Hora', value: timeRange(start.time, end.time) },
      { label: 'Valor', value: formatMoney(b.price_cents), big: true },
      { label: 'Origen', value: origin.value, icon: origin.icon }
    ];
    if (b.created_by_name && b.origin !== 'public') rows.push({ label: 'Creada por', value: b.created_by_name });
    if (created) {
      rows.push({
        label: 'Creada',
        value: `${shortDate(created.date).split(' ').slice(1).join(' ')}, ${clockText(created.time)}`
      });
    }
    return rows;
  }

  navigateDay(offset: number): void {
    const curr = new Date(this.currentDate() + 'T12:00:00-05:00');
    curr.setDate(curr.getDate() + offset);
    const dateStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Bogota',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(curr);
    this.setDate(dateStr);
  }

  setDate(dateStr: string): void {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return;
    this.currentDate.set(dateStr);
    const clubId = this.getActiveClubId();
    if (clubId) this.loadBookings(clubId);
  }

  goToToday(): void {
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Bogota',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
    this.setDate(today);
  }

  openNewBookingModal(): void {
    this.errorMessage.set(null);
    this.modalDate = this.currentDate();
    this.modalTime = '14:00';
    this.modalDurationMinutes = 60;
    this.modalCustomerName = '';
    this.modalCustomerDialCode = DEFAULT_DIAL_CODE;
    this.modalCustomerPhone = '';
    this.modalPaymentStatus = 'pending';
    this.prepareBookingForm();
    this.showCreateBookingModal.set(true);
  }

  openSlotBooking(courtId: string, hourStr: string, dateStr?: string): void {
    this.errorMessage.set(null);
    this.modalCourtId = courtId;
    this.modalDate = dateStr || this.currentDate();
    this.modalTime = hourStr;
    this.modalDurationMinutes = 60;
    this.modalCustomerName = '';
    this.modalCustomerDialCode = DEFAULT_DIAL_CODE;
    this.modalCustomerPhone = '';
    this.modalPaymentStatus = 'pending';
    this.prepareBookingForm();
    this.showCreateBookingModal.set(true);
  }

  onDurationChange(): void {
    const court = this.courts().find(c => c.id === this.modalCourtId);
    let baseHourly = court?.price_per_hour_cents || 6000000;
    if (court?.pricing_rules && court.pricing_rules.length > 0 && this.modalTime) {
      const match = court.pricing_rules.find(r => this.modalTime >= r.start_time && this.modalTime < r.end_time);
      if (match) {
        baseHourly = match.price_cents;
      }
    }
    const calculatedCents = Math.round((baseHourly * (Number(this.modalDurationMinutes) || 60)) / 60);
    this.modalPricePesos = Math.round(calculatedCents / 100);
  }

  openBookingDetails(b: AdminBooking): void {
    this.confirmingCancelBooking.set(false);
    this.confirmingDeleteBooking.set(false);
    this.adminCancelReason = '';
    this.isEditingBooking.set(false);
    this.selectedBooking.set(b);
  }

  closeBookingDetails(): void {
    this.confirmingCancelBooking.set(false);
    this.confirmingDeleteBooking.set(false);
    this.isEditingBooking.set(false);
    this.adminCancelReason = '';
    this.selectedBooking.set(null);
  }

  startEditingBooking(): void {
    const b = this.selectedBooking();
    if (!b) return;
    this.editBookingCustomerName = b.customer_name || '';
    this.editBookingCustomerPhone = b.customer_phone || '';
    this.editBookingCustomerEmail = b.customer_email || '';
    this.editBookingPricePesos = Math.round((b.price_cents || 0) / 100);
    this.editBookingPaymentStatus = b.payment_status === 'paid' ? 'paid' : 'pending';
    this.isEditingBooking.set(true);
  }

  cancelEditingBooking(): void {
    this.isEditingBooking.set(false);
  }

  saveBookingEdits(): void {
    const b = this.selectedBooking();
    const clubId = this.getActiveClubId();
    if (!b || !clubId) return;

    if (!this.editBookingCustomerName.trim() || !this.editBookingCustomerPhone.trim()) {
      this.errorMessage.set('Nombre y teléfono son obligatorios.');
      return;
    }

    this.isSavingBookingEdits.set(true);
    this.errorMessage.set(null);

    const priceCents = Math.round(Number(this.editBookingPricePesos || 0) * 100);

    this.adminService
      .updateBooking(clubId, b.id, {
        customer_name: this.editBookingCustomerName.trim(),
        customer_phone: this.editBookingCustomerPhone.trim(),
        customer_email: this.editBookingCustomerEmail.trim() || undefined,
        price_cents: priceCents,
        payment_status: this.editBookingPaymentStatus
      })
      .subscribe({
        next: (updated) => {
          this.isSavingBookingEdits.set(false);
          this.isEditingBooking.set(false);
          this.selectedBooking.set(updated);
          this.feedbackMessage.set('Reserva actualizada exitosamente.');
          this.loadBookings(clubId);
        },
        error: (err) => {
          this.isSavingBookingEdits.set(false);
          this.errorMessage.set(this.extractErrorMessage(err));
        }
      });
  }

  /** Marca pagada una reserva desde la lista del día, sin abrir el detalle. */
  quickPay(b: AdminBooking): void {
    const clubId = this.getActiveClubId();
    if (!clubId) return;
    this.errorMessage.set(null);
    this.adminService.updateBooking(clubId, b.id, { payment_status: 'paid' }).subscribe({
      next: () => {
        this.feedbackMessage.set(`Pago de ${b.customer_name} marcado como pagado.`);
        this.loadBookings(clubId);
      },
      error: (err) => this.errorMessage.set(this.extractErrorMessage(err))
    });
  }

  /** Confirma asistencia (queda pagada) o inasistencia desde la lista del día. */
  quickStatus(b: AdminBooking, status: 'completed' | 'no_show'): void {
    const clubId = this.getActiveClubId();
    if (!clubId) return;
    this.errorMessage.set(null);
    const paymentStatus = status === 'completed' ? 'paid' : undefined;
    this.adminService.updateBookingStatus(clubId, b.id, status, undefined, paymentStatus).subscribe({
      next: () => {
        this.feedbackMessage.set(
          status === 'completed' ? `${b.customer_name}: asistió y quedó pagada.` : `${b.customer_name}: marcada como no asistió.`
        );
        this.loadBookings(clubId);
      },
      error: (err) => this.errorMessage.set(this.extractErrorMessage(err))
    });
  }

  togglePaymentStatus(b: AdminBooking | null): void {
    const clubId = this.getActiveClubId();
    if (!b || !clubId) return;

    const newPaymentStatus = b.payment_status === 'paid' ? 'pending' : 'paid';
    this.isUpdatingPaymentStatus.set(true);
    this.errorMessage.set(null);

    this.adminService
      .updateBooking(clubId, b.id, { payment_status: newPaymentStatus })
      .subscribe({
        next: (updated) => {
          this.isUpdatingPaymentStatus.set(false);
          this.selectedBooking.set(updated);
          this.feedbackMessage.set(`Pago actualizado a '${newPaymentStatus === 'paid' ? 'PAGADO' : 'PENDIENTE'}'.`);
          this.loadBookings(clubId);
        },
        error: (err) => {
          this.isUpdatingPaymentStatus.set(false);
          this.errorMessage.set(this.extractErrorMessage(err));
        }
      });
  }

  openNewBlockModal(options?: { courtId?: string; hourStr?: string }): void {
    this.blockModalCourtId = options?.courtId || '';
    this.blockModalKind = 'maintenance';
    this.blockModalReason = '';
    this.blockModalDate = this.currentDate();
    this.blockModalStartTime = options?.hourStr || '08:00';

    if (options?.hourStr) {
      const [h] = options.hourStr.split(':').map(Number);
      const nextH = Math.min(23, h + 2);
      this.blockModalEndTime = `${nextH.toString().padStart(2, '0')}:00`;
    } else {
      this.blockModalEndTime = '12:00';
    }

    this.blockModalWholeDay = false;
    this.showCreateBlockModal.set(true);
  }

  openBlockDetails(b: AdminBlock): void {
    this.selectedBlock.set(b);
  }

  submitBlock(): void {
    const clubId = this.getActiveClubId();
    if (!clubId) return;

    this.errorMessage.set(null);
    this.isSubmittingBlock.set(true);

    const date = this.blockModalDate || this.currentDate();
    let startIso: string;
    let endIso: string;

    if (this.blockModalWholeDay) {
      startIso = `${date}T00:00:00-05:00`;
      endIso = `${date}T23:59:59-05:00`;
    } else {
      startIso = this.toClubIso(date, this.blockModalStartTime);
      endIso = this.toClubIso(date, this.blockModalEndTime);
    }

    const payload: AdminCreateBlock = {
      court_id: this.blockModalCourtId ? this.blockModalCourtId : null,
      period_start: startIso,
      period_end: endIso,
      kind: this.blockModalKind,
      reason: this.blockModalReason.trim() || undefined
    };

    this.adminService.createBlock(clubId, payload).subscribe({
      next: (created) => {
        this.isSubmittingBlock.set(false);
        this.showCreateBlockModal.set(false);
        const courtName = this.getCourtNameById(created.court_id);
        this.feedbackMessage.set(
          `Horario bloqueado exitosamente para ${courtName} (${this.getBlockKindLabel(created.kind)}). Este horario ya no estará disponible para reservas públicas ni en mostrador.`
        );
        this.loadBookings(clubId);
      },
      error: (err) => {
        this.isSubmittingBlock.set(false);
        this.errorMessage.set(this.extractErrorMessage(err));
      }
    });
  }

  handleDeleteBlock(blockId: string): void {
    const clubId = this.getActiveClubId();
    if (!clubId) return;

    this.errorMessage.set(null);
    this.adminService.deleteBlock(clubId, blockId).subscribe({
      next: () => {
        this.selectedBlock.set(null);
        this.feedbackMessage.set('Horario desbloqueado con éxito. La cancha vuelve a estar disponible.');
        this.loadBookings(clubId);
      },
      error: (err) => this.errorMessage.set(this.extractErrorMessage(err))
    });
  }

  getCourtNameById(courtId: string | null): string {
    if (!courtId) return 'Todas las canchas (Club Completo)';
    const found = this.courts().find((c) => c.id === courtId);
    return found ? `${found.name} (${found.sport})` : 'Cancha';
  }

  blockKindIcon(kind: string): IconName {
    return blockKindInfo(kind).icon;
  }

  getBlockKindLabel(kind: string): string {
    return blockKindInfo(kind).label;
  }

  toClubIso(date: string, time: string): string {
    const timeNorm = time.length === 5 ? `${time}:00` : time;
    return `${date}T${timeNorm}-05:00`;
  }

  formatBlockPeriod(block: AdminBlock): string {
    const start = new Date(block.period_start);
    const end = new Date(block.period_end);
    const dateStr = start.toLocaleDateString('es-CO', {
      timeZone: 'America/Bogota',
      weekday: 'short',
      day: 'numeric',
      month: 'short'
    });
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
    return `${dateStr} • ${sh} a ${eh}`;
  }

  formatBookingTime(booking: AdminBooking | null | undefined): string {
    if (!booking) return '';
    const start = new Date(booking.period_start);
    const end = new Date(booking.period_end);
    const dateStr = start.toLocaleDateString('es-CO', {
      timeZone: 'America/Bogota',
      weekday: 'short',
      day: 'numeric',
      month: 'short'
    });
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
    return `${dateStr} • ${sh} a ${eh}`;
  }

  submitManualBooking(): void {
    const clubId = this.getActiveClubId();
    if (!clubId) return;

    this.errorMessage.set(null);
    this.isSubmitting.set(true);
    const bookingDate = this.modalDate || this.currentDate();
    const periodStart = this.toClubIso(bookingDate, this.modalTime);

    const rawPhone = this.modalCustomerPhone.trim();
    const formattedPhone = rawPhone.startsWith('+') ? rawPhone : `${this.modalCustomerDialCode} ${rawPhone}`.trim();

    this.adminService
      .createBooking(clubId, {
        court_id: this.modalCourtId,
        period_start: periodStart,
        duration_minutes: Number(this.modalDurationMinutes) || 60,
        customer_name: this.modalCustomerName.trim(),
        customer_phone: formattedPhone,
        customer_email: this.modalCustomerEmail.trim() || undefined,
        price_cents: Math.round(Number(this.modalPricePesos || 0) * 100) || 8000000,
        payment_status: this.modalPaymentStatus
      })
      .subscribe({
        next: (created) => {
          if (created?.id) {
            this.locallyCreatedBookingIds.add(created.id);
          }
          this.isSubmitting.set(false);
          this.showCreateBookingModal.set(false);
          this.feedbackMessage.set('Reserva creada exitosamente.');
          if (this.currentDate() !== bookingDate) {
            this.currentDate.set(bookingDate);
          }
          this.loadBookings(clubId);
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.errorMessage.set(this.extractErrorMessage(err));
        }
      });
  }

  updateStatus(newStatus: 'cancelled' | 'no_show' | 'completed' | 'confirmed'): void {
    const b = this.selectedBooking();
    const clubId = this.getActiveClubId();
    if (!b || !clubId) return;

    this.errorMessage.set(null);
    const paymentStatus = newStatus === 'completed' ? 'paid' : undefined;
    this.adminService.updateBookingStatus(clubId, b.id, newStatus, undefined, paymentStatus).subscribe({
      next: () => {
        this.selectedBooking.set(null);
        this.feedbackMessage.set(
          newStatus === 'completed'
            ? 'Reserva completada y pago marcado como pagado automáticamente.'
            : `Reserva actualizada a '${this.getBookingStatusLabel(newStatus)}'.`
        );
        this.loadBookings(clubId);
      },
      error: (err) => this.errorMessage.set(this.extractErrorMessage(err))
    });
  }

  confirmCancelBooking(): void {
    const b = this.selectedBooking();
    const clubId = this.getActiveClubId();
    if (!b || !clubId) return;

    this.isUpdatingBookingStatus.set(true);
    this.errorMessage.set(null);

    const reason = this.adminCancelReason.trim() || 'Cancelada por el personal del club';
    this.adminService.updateBookingStatus(clubId, b.id, 'cancelled', reason).subscribe({
      next: () => {
        this.isUpdatingBookingStatus.set(false);
        this.confirmingCancelBooking.set(false);
        this.adminCancelReason = '';
        this.selectedBooking.set(null);
        this.feedbackMessage.set(`Reserva de ${b.customer_name} cancelada exitosamente.`);
        this.loadBookings(clubId);
      },
      error: (err) => {
        this.isUpdatingBookingStatus.set(false);
        this.errorMessage.set(this.extractErrorMessage(err));
      }
    });
  }

  confirmDeleteBooking(): void {
    const b = this.selectedBooking();
    const clubId = this.getActiveClubId();
    if (!b || !clubId) return;

    this.isDeletingBooking.set(true);
    this.errorMessage.set(null);

    this.adminService.deleteBooking(clubId, b.id).subscribe({
      next: () => {
        this.isDeletingBooking.set(false);
        this.confirmingDeleteBooking.set(false);
        this.selectedBooking.set(null);
        this.feedbackMessage.set(`Reserva #${b.code} (${b.customer_name}) eliminada definitivamente.`);
        this.loadBookings(clubId);
      },
      error: (err) => {
        this.isDeletingBooking.set(false);
        this.errorMessage.set(this.extractErrorMessage(err));
      }
    });
  }

  handleSaveCourt(event: { courtId?: string; data: AdminCourtCreate }): void {
    const clubId = this.getActiveClubId();
    if (!clubId) return;

    this.errorMessage.set(null);
    const cleanData: AdminCourtCreate = {
      name: event.data.name.trim(),
      sport: event.data.sport.trim(),
      surface: event.data.surface,
      player_format: event.data.player_format,
      is_covered: !!event.data.is_covered,
      has_lighting: !!event.data.has_lighting,
      position: Number(event.data.position) || 1,
      price_per_hour_cents: event.data.price_per_hour_cents,
      pricing_rules: event.data.pricing_rules
    };

    if (event.courtId) {
      this.adminService.updateCourt(clubId, event.courtId, cleanData).subscribe({
        next: () => {
          this.feedbackMessage.set('Cancha actualizada correctamente.');
          this.loadCourts(clubId);
        },
        error: (err) => this.errorMessage.set(this.extractErrorMessage(err))
      });
    } else {
      this.adminService.createCourt(clubId, cleanData).subscribe({
        next: () => {
          this.feedbackMessage.set('Nueva cancha creada exitosamente.');
          this.loadCourts(clubId);
        },
        error: (err) => this.errorMessage.set(this.extractErrorMessage(err))
      });
    }
  }

  handleToggleCourt(court: AdminCourt): void {
    const clubId = this.getActiveClubId();
    if (!clubId) return;

    this.errorMessage.set(null);
    this.adminService.updateCourt(clubId, court.id, { is_active: !court.is_active }).subscribe({
      next: () => {
        this.feedbackMessage.set(`Cancha '${court.name}' ${court.is_active ? 'pausada' : 'activada'}.`);
        this.loadCourts(clubId);
      },
      error: (err) => this.errorMessage.set(this.extractErrorMessage(err))
    });
  }

  handleSaveLayout(layout: ClubLayout): void {
    const clubId = this.getActiveClubId();
    if (!clubId) return;

    this.errorMessage.set(null);
    this.isSavingLayout.set(true);

    const cleanPayload: ClubLayout = {
      name: layout.name || 'Planta Principal',
      view_box_w: layout.view_box_w || 1000,
      view_box_h: layout.view_box_h || 800,
      courts: (layout.courts || []).map((c) => ({
        court_id: c.court_id,
        shape: {
          kind: 'rect',
          x: Math.round(Number(c.shape?.x) || 50),
          y: Math.round(Number(c.shape?.y) || 50),
          w: Math.round(Number(c.shape?.w) || 160),
          h: Math.round(Number(c.shape?.h) || 240),
          rotation: Math.round(Number(c.shape?.rotation) || 0)
        }
      })),
      decorations: (layout.decorations || []).map((d) => ({
        label: d.label,
        icon: d.icon,
        shape: {
          kind: 'rect',
          x: Math.round(Number(d.shape?.x) || 50),
          y: Math.round(Number(d.shape?.y) || 50),
          w: Math.round(Number(d.shape?.w) || 200),
          h: Math.round(Number(d.shape?.h) || 60),
          rotation: Math.round(Number(d.shape?.rotation) || 0)
        }
      }))
    };

    this.adminService.updateLayout(clubId, cleanPayload).subscribe({
      next: (saved) => {
        this.isSavingLayout.set(false);
        this.layoutData.set(saved);
        this.feedbackMessage.set('Plano y ubicaciones de canchas guardados exitosamente.');
      },
      error: (err) => {
        this.isSavingLayout.set(false);
        this.errorMessage.set(this.extractErrorMessage(err));
      }
    });
  }

  loadBusinessHours(clubId: string): void {
    this.adminService.getBusinessHours(clubId).subscribe({
      next: (hours) => this.businessHours.set(hours),
      error: (e) => console.error('Error fetching business hours', e)
    });
  }

  onClubUpdated(u: { name: string; logo_url: string | null }): void {
    this.clubInfo.update((i) => (i ? { ...i, club_name: u.name, logo_url: u.logo_url } : i));
  }

  loadClubSettings(clubId: string): void {
    this.adminService.getSettings(clubId).subscribe({
      next: (s) => {
        this.settingsAllowedDurations.set(s.allowed_durations || [60]);
        this.settingsDefaultDuration.set(s.default_duration || 60);
        this.settingsSlotStep.set(s.slot_step_minutes ?? null);
        this.settingsCourtSelectionMode.set(s.court_selection_mode || 'manual');

        const a = s.announcement;
        if (a) {
          this.announcementActive.set(!!a.is_active);
          this.announcementTitle.set(a.title || '');
          this.announcementTag.set(a.tag || 'Campeonato');
          this.announcementDescription.set(a.description || '');
          this.announcementImageUrl.set(a.image_url || '');
          this.announcementActionType.set(a.action_type || 'whatsapp');
          this.announcementActionLabel.set(a.action_label || 'Hablar con el Encargado');
          this.announcementActionPhone.set(a.action_phone || '');
          this.announcementActionUrl.set(a.action_url || '');
        } else {
          this.announcementActive.set(false);
          this.announcementTitle.set('');
          this.announcementTag.set('Campeonato');
          this.announcementDescription.set('');
          this.announcementImageUrl.set('');
          this.announcementActionType.set('whatsapp');
          this.announcementActionLabel.set('Hablar con el Encargado');
          this.announcementActionPhone.set('');
          this.announcementActionUrl.set('');
        }
      },
      error: (e) => console.error('Error fetching club settings', e)
    });
  }

  toggleDuration(minutes: number): void {
    const current = [...this.settingsAllowedDurations()];
    const index = current.indexOf(minutes);
    if (index >= 0) {
      if (current.length === 1) {
        alert('Debe haber al menos una duración habilitada para reservas.');
        return;
      }
      current.splice(index, 1);
    } else {
      current.push(minutes);
      current.sort((a, b) => a - b);
    }
    this.settingsAllowedDurations.set(current);
    if (!current.includes(this.settingsDefaultDuration())) {
      this.settingsDefaultDuration.set(current[0]);
    }
  }

  handleSaveSettings(): void {
    const clubId = this.getActiveClubId();
    if (!clubId) return;

    this.errorMessage.set(null);
    this.isSavingSettings.set(true);

    this.adminService
      .updateSettings(clubId, {
        allowed_durations: this.settingsAllowedDurations(),
        default_duration: this.settingsDefaultDuration(),
        slot_step_minutes: this.settingsSlotStep(),
        court_selection_mode: this.settingsCourtSelectionMode(),
        announcement: {
          is_active: this.announcementActive(),
          title: this.announcementTitle(),
          tag: this.announcementTag(),
          description: this.announcementDescription(),
          image_url: this.announcementImageUrl() || null,
          action_type: this.announcementActionType(),
          action_label: this.announcementActionLabel() || 'Hablar con el Encargado',
          action_phone: this.announcementActionPhone() || null,
          action_url: this.announcementActionUrl() || null
        }
      })
      .subscribe({
        next: (updated) => {
          this.isSavingSettings.set(false);
          this.settingsAllowedDurations.set(updated.allowed_durations);
          this.settingsDefaultDuration.set(updated.default_duration);
          this.settingsSlotStep.set(updated.slot_step_minutes ?? null);
          this.settingsCourtSelectionMode.set(updated.court_selection_mode || 'manual');
          this.feedbackMessage.set('Configuración y publicidad guardadas exitosamente.');
        },
        error: (err) => {
          this.isSavingSettings.set(false);
          this.errorMessage.set(this.extractErrorMessage(err));
        }
      });
  }

  handleSaveHours(hours: BusinessHourItem[]): void {
    const clubId = this.getActiveClubId();
    if (!clubId) return;

    this.errorMessage.set(null);
    this.isSavingHours.set(true);

    this.adminService.updateBusinessHours(clubId, hours).subscribe({
      next: (updated) => {
        this.isSavingHours.set(false);
        this.businessHours.set(updated);
        this.feedbackMessage.set('Horarios de atención guardados y sincronizados correctamente.');
      },
      error: (err) => {
        this.isSavingHours.set(false);
        this.errorMessage.set(this.extractErrorMessage(err));
      }
    });
  }

  handleCreateStaff(staffData: ClubStaffCreate): void {
    const clubId = this.getActiveClubId();
    if (!clubId) return;

    this.errorMessage.set(null);
    const cleanData: ClubStaffCreate = {
      full_name: staffData.full_name.trim(),
      email: staffData.email.trim().toLowerCase(),
      role: staffData.role,
      password: staffData.password?.trim() || '',
      phone: staffData.phone?.trim() || undefined
    };

    this.adminService.createStaff(clubId, cleanData).subscribe({
      next: (created) => {
        this.feedbackMessage.set(
          `Recepcionista '${created.user_full_name}' registrado exitosamente para este club.`
        );
        this.loadStaff(clubId);
      },
      error: (err) => this.errorMessage.set(this.extractErrorMessage(err))
    });
  }

  handleDeleteStaff(memberId: string): void {
    const clubId = this.getActiveClubId();
    if (!clubId) return;

    this.errorMessage.set(null);

    this.adminService.deleteStaff(clubId, memberId).subscribe({
      next: () => {
        this.feedbackMessage.set('Acceso revocado correctamente.');
        this.loadStaff(clubId);
      },
      error: (err) => this.errorMessage.set(this.extractErrorMessage(err))
    });
  }

  formatCents(cents?: number): string {
    if (!cents) return '$ 0';
    return (cents / 100).toLocaleString('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0
    });
  }

  getBookingStatusLabel(status?: string): string {
    if (!status) return '';
    switch (status) {
      case 'confirmed':
        return 'Confirmada';
      case 'held':
        return 'En Proceso...';
      case 'completed':
        return 'Finalizada';
      case 'cancelled':
        return 'Cancelada';
      case 'no_show':
        return 'No Asistió';
      case 'expired':
        return 'Expirada';
      default:
        return status;
    }
  }

  openShareModal(): void {
    this.hasCopiedLink.set(false);
    this.hasCopiedMessage.set(false);
    this.showShareModal.set(true);
  }

  closeShareModal(): void {
    this.showShareModal.set(false);
  }

  copyPublicLink(): void {
    const url = this.publicPortalUrl();
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => {
        this.hasCopiedLink.set(true);
        setTimeout(() => this.hasCopiedLink.set(false), 2500);
      });
    }
  }

  copyFullMessage(): void {
    const msg = `¡Hola! Ya puedes reservar tu cancha en ${this.clubName()} online y en tiempo real. Ingresa aquí para ver las canchas libres y elegir tu horario: ${this.publicPortalUrl()}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(msg).then(() => {
        this.hasCopiedMessage.set(true);
        setTimeout(() => this.hasCopiedMessage.set(false), 2500);
      });
    }
  }

  shareViaWhatsapp(): void {
    const msg = `¡Hola! Reserva tu cancha en ${this.clubName()} online aquí: ${this.publicPortalUrl()}`;
    const url = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    if (typeof window !== 'undefined') {
      window.open(url, '_blank');
    }
  }

  cleanPhoneForWhatsApp(phone?: string | null): string {
    if (!phone) return '';
    const clean = phone.replace(/\D/g, '');
    if (clean.length === 10) return `57${clean}`;
    return clean;
  }

  openWhatsAppChat(b?: AdminBooking | null): void {
    if (!b || !b.customer_phone) return;
    const phone = this.cleanPhoneForWhatsApp(b.customer_phone);
    const isAuto = this.settingsCourtSelectionMode() === 'by_category';
    const courtPart = isAuto ? 'tu reserva deportiva' : `tu turno en ${b.court_name}`;
    const msg = `¡Hola ${b.customer_name}! Te escribimos de ${this.clubName()} respecto a ${courtPart}.`;
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
    if (typeof window !== 'undefined') {
      window.open(url, '_blank');
    }
  }

  openWhatsAppConfirmBooking(b?: AdminBooking | null): void {
    if (!b || !b.customer_phone) return;
    const phone = this.cleanPhoneForWhatsApp(b.customer_phone);
    const timeDisplay = this.formatBookingTime(b);
    const isAuto = this.settingsCourtSelectionMode() === 'by_category';
    const courtLine = isAuto ? '' : `Cancha: ${b.court_name}\n`;
    const msg = `¡Hola ${b.customer_name}! Te saludamos de ${this.clubName()}.\n\nQueremos confirmar los detalles de tu reserva:\n${courtLine}Fecha y horario: ${timeDisplay}\nCódigo de reserva: ${b.code}\n\n¿Nos confirmas tu asistencia? ¡Te esperamos en la cancha!`;
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
    if (typeof window !== 'undefined') {
      window.open(url, '_blank');
    }
  }

  openPublicPortal(): void {
    if (typeof window !== 'undefined') {
      window.open(this.publicPortalUrl(), '_blank');
    }
  }

  toggleNotificationsPanel(): void {
    this.showNotificationsPanel.update((v) => !v);
  }

  markAllNotificationsRead(): void {
    this.notifService.markAllAsRead();
  }

  clearAllNotifications(): void {
    this.notifService.clearAll();
  }

  formatNotifTimeAgo(isoStr: string): string {
    return this.notifService.formatTimeAgo(isoStr);
  }

  handleNotificationClick(n: ClubNotification): void {
    this.notifService.markAsRead(n.id);
    if (n.bookingId) {
      const b = this.bookings().find((item) => item.id === n.bookingId);
      if (b) {
        const bDate = b.period_start.split('T')[0];
        if (bDate && bDate !== this.currentDate()) {
          this.currentDate.set(bDate);
        }
        this.openBookingDetails(b);
        this.showNotificationsPanel.set(false);
      }
    }
  }

  logout(): void {
    this.authStore.clearSession();
    this.router.navigate(['/auth/login']);
  }
}
