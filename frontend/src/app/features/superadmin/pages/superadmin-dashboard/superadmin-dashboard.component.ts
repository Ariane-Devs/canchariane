import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthStore } from '../../../../core/state/auth.store';
import { initials } from '../../../../shared/format';
import { KDrawerComponent } from '../../../../shared/ui/k-drawer.component';
import { KIconComponent } from '../../../../shared/ui/k-icon.component';
import { KLogoComponent } from '../../../../shared/ui/k-logo.component';
import { KModalComponent } from '../../../../shared/ui/k-modal.component';
import { KSwitchComponent } from '../../../../shared/ui/k-switch.component';
import {
  SuperadminClub,
  SuperadminClubCreate,
  SuperadminClubUpdate,
  SuperadminService,
  SuperadminStats
} from '../../services/superadmin.service';

@Component({
  selector: 'app-superadmin-dashboard',
  standalone: true,
  imports: [NgTemplateOutlet, FormsModule, RouterLink, KDrawerComponent, KIconComponent, KLogoComponent, KModalComponent, KSwitchComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen bg-surface text-ink">
      <!-- Riel oscuro (escritorio) -->
      <nav class="fixed inset-y-0 left-0 z-30 hidden w-24 flex-col gap-1 bg-ink p-2 lg:flex" aria-label="Consola de Kancha">
        <div class="flex justify-center pb-4 pt-3"><k-logo [size]="40" [wordmark]="false" [inverted]="true" /></div>
        <a href="#clubes" aria-current="page" class="flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-md bg-accent-300 text-caption font-semibold text-ink no-underline" (click)="$event.preventDefault()">
          <k-icon name="layout-grid" [size]="24" /> Clubes
        </a>
        <a routerLink="/admin" class="flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-md text-caption font-semibold text-on-brand-muted no-underline hover:text-on-brand">
          <k-icon name="calendar" [size]="24" /> Panel
        </a>
        <button type="button" class="mt-auto flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-md border-0 bg-transparent text-caption font-semibold text-on-brand-muted hover:text-on-brand" (click)="logout()">
          <k-icon name="log-out" [size]="24" /> Salir
        </button>
      </nav>

      <div class="lg:pl-24">
        <header class="sticky top-0 z-20 flex items-center gap-3 bg-ink px-4 py-3 text-on-brand lg:hidden">
          <k-logo [size]="28" [inverted]="true" />
          <span class="rounded-sm bg-accent-300 px-2 py-0.5 text-label font-bold text-ink">Consola</span>
          <button type="button" class="k-btn k-btn--ghost ml-auto text-on-brand" (click)="logout()"><k-icon name="log-out" /> Salir</button>
        </header>

        <main class="mx-auto w-full max-w-[1600px] px-4 py-4 lg:px-8 lg:py-6">
          <div class="mb-3 lg:mb-4 flex items-end justify-between gap-3">
            <div>
              <p class="m-0 text-label font-semibold text-ink-muted">Consola de Kancha</p>
              <h1 class="m-0 font-display text-display-lg uppercase leading-none">Clubes</h1>
            </div>
            <button type="button" class="k-btn k-btn--primary" (click)="openCreateModal()"><k-icon name="plus" /> Crear club</button>
          </div>

          @if (feedbackMessage()) {
            <p class="k-alert k-alert--success mb-3 lg:mb-4 mt-0" role="status">
              <k-icon name="check" />
              <span class="flex-1">{{ feedbackMessage() }}</span>
              <button type="button" class="k-btn k-btn--ghost k-btn--icon -my-2 -mr-2 text-pagado-fg" aria-label="Cerrar aviso" (click)="feedbackMessage.set(null)"><k-icon name="close" [size]="18" /></button>
            </p>
          }

          <!-- Cifras -->
          <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <section class="k-club" aria-label="Clubes activos">
              <p class="m-0 text-label text-ink-muted">Clubes activos</p>
              <p class="k-num m-0 font-display text-display-lg leading-none">{{ stats()?.active_clubs ?? 0 }}</p>
              <p class="m-0 text-label text-ink-muted">De {{ stats()?.total_clubs ?? 0 }} registrados</p>
            </section>
            <section class="k-club" aria-label="Suspendidos">
              <p class="m-0 text-label text-ink-muted">Sin servicio</p>
              <p class="k-num m-0 font-display text-display-lg leading-none">{{ inactiveCount() }}</p>
              <p class="m-0 text-label text-ink-muted">No reciben reservas</p>
            </section>
            <section class="k-club" aria-label="Canchas">
              <p class="m-0 text-label text-ink-muted">Canchas</p>
              <p class="k-num m-0 font-display text-display-lg leading-none">{{ stats()?.total_courts ?? 0 }}</p>
              <p class="m-0 text-label text-ink-muted">En toda la plataforma</p>
            </section>
            <section class="k-club" aria-label="Reservas">
              <p class="m-0 text-label text-ink-muted">Reservas</p>
              <p class="k-num m-0 font-display text-display-lg leading-none">{{ stats()?.total_bookings ?? 0 }}</p>
              <p class="m-0 text-label text-ink-muted">En total</p>
            </section>
          </div>

          <!-- Búsqueda y filtros -->
          <div class="mt-3 lg:mt-4 flex flex-col gap-3 lg:flex-row lg:items-center">
            <label class="k-input flex items-center gap-2 text-ink-muted focus-within:outline-3 focus-within:outline-brand-600 lg:w-80">
              <k-icon name="search" />
              <input type="search" class="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-muted" placeholder="Buscar club" aria-label="Buscar club por nombre o dirección del portal" [(ngModel)]="searchQuery" name="buscar" (ngModelChange)="onSearchChange()" />
            </label>
            <div role="group" aria-label="Filtrar por estado" class="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0">
              @for (f of statusFilters; track f.key) {
                <button
                  type="button"
                  class="inline-flex min-h-10 lg:min-h-11 shrink-0 items-center rounded-full px-4 text-body-strong"
                  [class]="selectedStatus === f.key ? 'bg-ink text-surface-raised' : 'border border-line bg-surface-raised'"
                  [attr.aria-pressed]="selectedStatus === f.key"
                  (click)="setStatus(f.key)"
                >{{ f.label }}</button>
              }
            </div>
          </div>

          @if (clubs().length === 0) {
            <div class="mt-3 lg:mt-4 flex flex-col items-center gap-3 rounded-lg border border-line bg-surface-raised px-4 py-4 lg:py-10 text-center">
              <span class="flex size-14 items-center justify-center rounded-full bg-surface-sunken text-ink-muted"><k-icon name="search" [size]="28" /></span>
              <h2 class="m-0 text-title font-bold">No hay clubes con esos filtros</h2>
              <p class="m-0 max-w-[280px] text-body text-ink-muted">Prueba con otra búsqueda o crea un club nuevo.</p>
            </div>
          } @else {
            <!-- Tabla (escritorio) -->
            <div class="mt-3 lg:mt-4 hidden rounded-lg border border-line bg-surface-raised lg:block">
              <table class="w-full border-collapse text-left">
                <thead>
                  <tr class="border-b border-line text-label text-ink-muted">
                    <th scope="col" class="px-4 py-3 font-semibold">Club</th>
                    <th scope="col" class="px-4 py-3 font-semibold">Dirección</th>
                    <th scope="col" class="px-4 py-3 text-right font-semibold">Canchas</th>
                    <th scope="col" class="px-4 py-3 text-right font-semibold">Miembros</th>
                    <th scope="col" class="px-4 py-3 font-semibold">Estado</th>
                    <th scope="col" class="px-4 py-3"><span class="sr-only">Acciones</span></th>
                  </tr>
                </thead>
                <tbody>
                  @for (c of clubs(); track c.id) {
                    <tr class="border-b border-line-subtle last:border-b-0">
                      <td class="px-4 py-3">
                        <span class="flex items-center gap-3">
                          <span class="flex size-9 shrink-0 items-center justify-center rounded-md bg-ink text-label font-bold text-surface-raised" aria-hidden="true">{{ initials(c.name) }}</span>
                          <span class="min-w-0">
                            <span class="block text-body-strong">{{ c.name }}</span>
                            <span class="block text-label text-ink-muted">/c/{{ c.slug }}</span>
                          </span>
                        </span>
                      </td>
                      <td class="max-w-[260px] truncate px-4 py-3 text-body text-ink-muted">{{ c.address || '—' }}</td>
                      <td class="k-num px-4 py-3 text-right text-body">{{ c.courts_count }}</td>
                      <td class="k-num px-4 py-3 text-right text-body">{{ c.members_count }}</td>
                      <td class="px-4 py-3"><ng-container *ngTemplateOutlet="stateTag; context: { $implicit: c }" /></td>
                      <td class="px-4 py-3"><div class="flex items-center justify-end gap-2"><ng-container *ngTemplateOutlet="rowActions; context: { $implicit: c }" /></div></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <!-- Tarjetas (celular) -->
            <ul class="m-0 mt-3 lg:mt-4 flex list-none flex-col gap-3 p-0 lg:hidden">
              @for (c of clubs(); track c.id) {
                <li class="k-club">
                  <div class="flex items-center gap-3">
                    <span class="flex size-11 shrink-0 items-center justify-center rounded-md bg-ink text-label font-bold text-surface-raised" aria-hidden="true">{{ initials(c.name) }}</span>
                    <div class="min-w-0 flex-1">
                      <p class="m-0 truncate text-body-lg font-semibold">{{ c.name }}</p>
                      <p class="m-0 truncate text-label text-ink-muted">/c/{{ c.slug }} · {{ c.courts_count }} {{ c.courts_count === 1 ? 'cancha' : 'canchas' }} · {{ c.members_count }} {{ c.members_count === 1 ? 'miembro' : 'miembros' }}</p>
                    </div>
                  </div>
                  <div class="flex items-center justify-between gap-2">
                    <ng-container *ngTemplateOutlet="stateTag; context: { $implicit: c }" />
                    <div class="flex items-center gap-2"><ng-container *ngTemplateOutlet="rowActions; context: { $implicit: c }" /></div>
                  </div>
                </li>
              }
            </ul>
          }
        </main>
      </div>
    </div>

    <!-- Estado del club (icono + texto) -->
    <ng-template #stateTag let-c>
      @if (c.subscription_status === 'suspended') {
        <span class="k-tag k-tag--cancelada"><k-icon name="circle-slash" [size]="14" [strokeWidth]="2.4" /> Suspendido</span>
      } @else if (!isClubOnline(c)) {
        <span class="k-tag k-tag--pendiente"><k-icon name="hourglass" [size]="14" [strokeWidth]="2.4" /> Sin activar</span>
      } @else if (c.subscription_status === 'trial') {
        <span class="k-tag k-tag--confirmada"><k-icon name="check" [size]="14" [strokeWidth]="2.4" /> En prueba</span>
      } @else {
        <span class="k-tag k-tag--pagado"><k-icon name="check" [size]="14" [strokeWidth]="2.4" /> Activo</span>
      }
    </ng-template>

    <!-- Suspender o activar + menú -->
    <ng-template #rowActions let-c>
      @if (isClubOnline(c)) {
        <button type="button" class="k-btn k-btn--secondary" [attr.aria-label]="'Suspender ' + c.name" (click)="suspendingClub.set(c)"><k-icon name="circle-slash" /> Suspender</button>
      } @else {
        <button type="button" class="k-btn" [class]="c.subscription_status === 'suspended' ? 'k-btn--secondary' : 'k-btn--brand'" [attr.aria-label]="'Activar ' + c.name" (click)="togglePower(c)"><k-icon name="check" /> Activar</button>
      }
      <div class="relative">
        <button type="button" class="k-btn k-btn--secondary k-btn--icon" aria-haspopup="menu" [attr.aria-expanded]="openMenuId() === c.id" [attr.aria-label]="'Más opciones de ' + c.name" (click)="openMenuId.set(openMenuId() === c.id ? null : c.id)"><k-icon name="more" /></button>
        @if (openMenuId() === c.id) {
          <div class="fixed inset-0 z-40" (click)="openMenuId.set(null)"></div>
          <div role="menu" class="absolute right-0 top-12 z-50 w-56 rounded-lg border border-line bg-surface-raised p-1 shadow-lg" (keydown.escape)="openMenuId.set(null)">
            <button role="menuitem" type="button" class="k-btn k-btn--ghost w-full justify-start text-ink" (click)="openMenuId.set(null); openEditModal(c)"><k-icon name="pencil" /> Editar club</button>
            <button role="menuitem" type="button" class="k-btn k-btn--ghost w-full justify-start text-ink" (click)="openMenuId.set(null); openMemberModal(c)"><k-icon name="users" /> Gestionar miembros</button>
            <a role="menuitem" class="k-btn k-btn--ghost w-full justify-start text-ink" [href]="'/c/' + c.slug" target="_blank" rel="noopener noreferrer" (click)="openMenuId.set(null)"><k-icon name="globe" /> Ver portal público</a>
            <button role="menuitem" type="button" class="k-btn k-btn--ghost w-full justify-start text-cancelada-fg" (click)="openMenuId.set(null); openDeleteModal(c)"><k-icon name="trash" /> Eliminar club</button>
          </div>
        }
      </div>
    </ng-template>

    <!-- Crear club -->
    @if (showCreateModal()) {
      <k-drawer title="Crear club" (closed)="showCreateModal.set(false)">
        @if (modalError(); as msg) { <p class="k-alert k-alert--danger mb-3 mt-0" role="alert"><k-icon name="circle-alert" /> <span>{{ msg }}</span></p> }
        <form id="crear-club" class="flex flex-col gap-3 lg:gap-4" (ngSubmit)="submitCreateClub()">
          <div class="k-field">
            <label class="k-label" for="cc-nombre">Nombre del club</label>
            <input id="cc-nombre" name="ccNombre" class="k-input" type="text" required placeholder="Ej: Canchas El Dorado" [(ngModel)]="createForm.name" (ngModelChange)="onNameChange()" />
          </div>
          <div class="k-field">
            <label class="k-label" for="cc-slug">Dirección del portal</label>
            <div class="k-input flex items-center gap-1 text-ink-muted focus-within:outline-3 focus-within:outline-brand-600">/c/ <input id="cc-slug" name="ccSlug" class="min-w-0 flex-1 bg-transparent text-ink outline-none" type="text" required [(ngModel)]="createForm.slug" /></div>
            <span class="k-help">Así lo encuentran los jugadores: kancha.co/c/{{ createForm.slug || 'tu-club' }}</span>
          </div>
          <div class="grid gap-3 lg:gap-4 sm:grid-cols-2">
            <div class="k-field">
              <label class="k-label" for="cc-dir">Dirección (opcional)</label>
              <input id="cc-dir" name="ccDir" class="k-input" type="text" [(ngModel)]="createForm.address" />
            </div>
            <div class="k-field">
              <label class="k-label" for="cc-tel">Teléfono (opcional)</label>
              <input id="cc-tel" name="ccTel" class="k-input" type="tel" [(ngModel)]="createForm.phone" />
            </div>
          </div>

          <fieldset class="m-0 flex flex-col gap-3 border-0 p-0">
            <legend class="m-0 p-0 text-title font-bold">Primer administrador</legend>
            <p class="m-0 text-label text-ink-muted">Si lo dejas vacío, creas el club sin administrador y lo asignas después en "Gestionar miembros".</p>
            <div class="grid gap-3 lg:gap-4 sm:grid-cols-2">
              <div class="k-field">
                <label class="k-label" for="cc-an">Nombre</label>
                <input id="cc-an" name="ccAn" class="k-input" type="text" autocomplete="off" [(ngModel)]="createForm.admin_user_name" />
              </div>
              <div class="k-field">
                <label class="k-label" for="cc-ae">Correo</label>
                <input id="cc-ae" name="ccAe" class="k-input" type="email" autocomplete="off" placeholder="admin@club.co" [(ngModel)]="createForm.admin_user_email" />
              </div>
            </div>
            <div class="k-field">
              <label class="k-label" for="cc-ap">Contraseña inicial</label>
              <input id="cc-ap" name="ccAp" class="k-input" type="text" autocomplete="off" placeholder="Mínimo 6 caracteres" [(ngModel)]="createForm.admin_user_password" />
            </div>
          </fieldset>

          <div class="flex items-center gap-3">
            <k-switch [checked]="!!createForm.is_published" label="Activar el club ahora" (toggled)="createForm.is_published = !createForm.is_published" />
            <div>
              <p class="m-0 text-body-strong">Activar ahora</p>
              <p class="m-0 text-label text-ink-muted">Si lo dejas apagado, el club se crea sin recibir reservas.</p>
            </div>
          </div>
        </form>
        <div footer class="flex justify-end gap-2">
          <button type="button" class="k-btn k-btn--secondary" (click)="showCreateModal.set(false)">Cancelar</button>
          <button type="submit" form="crear-club" class="k-btn k-btn--primary" [disabled]="isSubmitting()"><k-icon name="check" /> {{ isSubmitting() ? 'Creando…' : 'Crear club' }}</button>
        </div>
      </k-drawer>
    }

    <!-- Editar club -->
    @if (editingClub(); as club) {
      <k-drawer title="Editar club" (closed)="editingClub.set(null)">
        @if (modalError(); as msg) { <p class="k-alert k-alert--danger mb-3 mt-0" role="alert"><k-icon name="circle-alert" /> <span>{{ msg }}</span></p> }
        <form id="editar-club" class="flex flex-col gap-3 lg:gap-4" (ngSubmit)="submitEditClub()">
          <div class="k-field">
            <label class="k-label" for="ec-nombre">Nombre del club</label>
            <input id="ec-nombre" name="ecNombre" class="k-input" type="text" required [(ngModel)]="editForm.name" />
          </div>
          <div class="k-field">
            <label class="k-label" for="ec-slug">Dirección del portal</label>
            <div class="k-input flex items-center gap-1 text-ink-muted focus-within:outline-3 focus-within:outline-brand-600">/c/ <input id="ec-slug" name="ecSlug" class="min-w-0 flex-1 bg-transparent text-ink outline-none" type="text" required [(ngModel)]="editForm.slug" /></div>
          </div>
          <div class="grid gap-3 lg:gap-4 sm:grid-cols-2">
            <div class="k-field">
              <label class="k-label" for="ec-dir">Dirección</label>
              <input id="ec-dir" name="ecDir" class="k-input" type="text" [(ngModel)]="editForm.address" />
            </div>
            <div class="k-field">
              <label class="k-label" for="ec-tel">Teléfono</label>
              <input id="ec-tel" name="ecTel" class="k-input" type="tel" [(ngModel)]="editForm.phone" />
            </div>
          </div>
          <div class="k-field">
            <label class="k-label" for="ec-zona">Zona horaria</label>
            <input id="ec-zona" name="ecZona" class="k-input" type="text" [(ngModel)]="editForm.timezone" />
          </div>
          <div class="k-field">
            <label class="k-label" for="ec-estado">Suscripción</label>
            <select id="ec-estado" name="ecEstado" class="k-input" [(ngModel)]="editForm.subscription_status">
              <option value="active">Activa</option>
              <option value="trial">En prueba</option>
              <option value="suspended">Suspendida</option>
            </select>
          </div>
          <div class="flex items-center gap-3">
            <k-switch [checked]="!!editForm.is_published" label="Mostrar el club en el directorio" (toggled)="editForm.is_published = !editForm.is_published" />
            <div>
              <p class="m-0 text-body-strong">Visible en el directorio</p>
              <p class="m-0 text-label text-ink-muted">Si lo apagas, los jugadores no lo encuentran.</p>
            </div>
          </div>
        </form>
        <div footer class="flex justify-end gap-2">
          <button type="button" class="k-btn k-btn--secondary" (click)="editingClub.set(null)">Cancelar</button>
          <button type="submit" form="editar-club" class="k-btn k-btn--primary" [disabled]="isSubmitting()"><k-icon name="check" /> {{ isSubmitting() ? 'Guardando…' : 'Guardar cambios' }}</button>
        </div>
      </k-drawer>
    }

    <!-- Miembros del club -->
    @if (managingMemberClub(); as club) {
      <k-drawer title="Miembros del club" (closed)="managingMemberClub.set(null)">
        <div class="k-club mb-3 lg:mb-4 flex-row items-center">
          <span class="flex size-11 shrink-0 items-center justify-center rounded-md bg-ink text-label font-bold text-surface-raised" aria-hidden="true">{{ initials(club.name) }}</span>
          <div class="min-w-0 flex-1">
            <p class="m-0 truncate text-body-lg font-semibold">{{ club.name }}</p>
            <p class="m-0 text-label text-ink-muted">{{ club.members_count }} {{ club.members_count === 1 ? 'miembro' : 'miembros' }} · {{ club.courts_count }} {{ club.courts_count === 1 ? 'cancha' : 'canchas' }}</p>
          </div>
        </div>
        @if (modalError(); as msg) { <p class="k-alert k-alert--danger mb-3 mt-0" role="alert"><k-icon name="circle-alert" /> <span>{{ msg }}</span></p> }
        <h3 class="m-0 text-title font-bold">Asignar a alguien</h3>
        <p class="m-0 mb-3 text-label text-ink-muted">Si el correo ya tiene cuenta, se le da acceso a este club. Si no, se crea con la contraseña que escribas.</p>
        <form id="asignar-miembro" class="flex flex-col gap-3 lg:gap-4" (ngSubmit)="submitAssignMember()">
          <div class="k-field">
            <label class="k-label" for="mb-correo">Correo</label>
            <input id="mb-correo" name="mbCorreo" class="k-input" type="email" required autocomplete="off" placeholder="persona@correo.com" [(ngModel)]="memberForm.email" />
          </div>
          <div class="k-field">
            <label class="k-label" for="mb-nombre">Nombre (si es una cuenta nueva)</label>
            <input id="mb-nombre" name="mbNombre" class="k-input" type="text" autocomplete="off" [(ngModel)]="memberForm.fullName" />
          </div>
          <div class="k-field">
            <label class="k-label" for="mb-clave">Contraseña (opcional)</label>
            <input id="mb-clave" name="mbClave" class="k-input" type="text" autocomplete="off" [(ngModel)]="memberForm.password" />
          </div>
          <div class="k-field">
            <label class="k-label" for="mb-rol">Rol</label>
            <select id="mb-rol" name="mbRol" class="k-input" [(ngModel)]="memberForm.role">
              <option value="admin">Administrador</option>
              <option value="staff">Recepcionista</option>
              <option value="owner">Dueño</option>
            </select>
          </div>
        </form>
        <div footer class="flex justify-end gap-2">
          <button type="button" class="k-btn k-btn--secondary" (click)="managingMemberClub.set(null)">Cerrar</button>
          <button type="submit" form="asignar-miembro" class="k-btn k-btn--primary" [disabled]="isSubmitting() || !memberForm.email.trim()"><k-icon name="check" /> {{ isSubmitting() ? 'Asignando…' : 'Asignar' }}</button>
        </div>
      </k-drawer>
    }

    <!-- Suspender -->
    @if (suspendingClub(); as club) {
      <k-modal title="¿Suspender {{ club.name }}?" icon="circle-slash" tone="apartada" (closed)="suspendingClub.set(null)">
        Su portal deja de recibir reservas y su equipo no podrá entrar al panel. Las reservas ya hechas se conservan. Puedes activarlo cuando quieras.
        <button actions type="button" class="k-btn k-btn--secondary" (click)="suspendingClub.set(null)">Volver</button>
        <button actions type="button" class="k-btn k-btn--danger" (click)="confirmSuspend()"><k-icon name="circle-slash" /> Sí, suspender</button>
      </k-modal>
    }

    <!-- Eliminar -->
    @if (deletingClub(); as club) {
      <k-modal title="¿Eliminar {{ club.name }}?" icon="trash" tone="danger" (closed)="deletingClub.set(null)">
        @if (hardDelete) {
          Se borran el club, sus canchas, sus reservas y el acceso de sus {{ club.members_count }} miembros. <b>No se puede deshacer.</b>
        } @else {
          El club deja de verse, se cancelan sus reservas activas y se desactivan sus canchas y su equipo.
        }
        Si solo quieres pausarlo, suspéndelo.
        @if (modalError(); as msg) { <p class="k-alert k-alert--danger mb-0 mt-3" role="alert"><k-icon name="circle-alert" /> <span>{{ msg }}</span></p> }
        <label class="mt-3 flex min-h-10 lg:min-h-11 items-center gap-3 text-left text-body text-ink">
          <input class="size-5 accent-brand-600" type="checkbox" name="borrarTodo" [(ngModel)]="hardDelete" /> Borrar todo definitivamente
        </label>
        <div class="k-field mt-2 text-left">
          <label class="k-label" for="el-confirma">Escribe <b>{{ club.name }}</b> para confirmar</label>
          <input id="el-confirma" name="elConfirma" class="k-input" type="text" autocomplete="off" [(ngModel)]="deleteConfirmText" />
        </div>
        <button actions type="button" class="k-btn k-btn--secondary" (click)="deletingClub.set(null)">Volver</button>
        <button actions type="button" class="k-btn k-btn--danger" [disabled]="isSubmitting() || deleteConfirmText.trim() !== club.name" (click)="confirmDeleteClub()"><k-icon name="trash" /> {{ isSubmitting() ? 'Eliminando…' : 'Eliminar club' }}</button>
      </k-modal>
    }
  
`
})
export class SuperadminDashboardComponent implements OnInit {
  readonly authStore = inject(AuthStore);
  private readonly superadminService = inject(SuperadminService);
  private readonly router = inject(Router);

  readonly stats = signal<SuperadminStats | null>(null);
  readonly clubs = signal<SuperadminClub[]>([]);
  readonly feedbackMessage = signal<string | null>(null);

  readonly showCreateModal = signal<boolean>(false);
  readonly editingClub = signal<SuperadminClub | null>(null);
  readonly managingMemberClub = signal<SuperadminClub | null>(null);
  readonly deletingClub = signal<SuperadminClub | null>(null);
  readonly isSubmitting = signal<boolean>(false);
  readonly modalError = signal<string | null>(null);

  readonly initials = initials;
  readonly openMenuId = signal<string | null>(null);
  readonly suspendingClub = signal<SuperadminClub | null>(null);
  deleteConfirmText = '';
  hardDelete = false;

  readonly statusFilters = [
    { key: 'all', label: 'Todos' },
    { key: 'active', label: 'Activos' },
    { key: 'suspended', label: 'Suspendidos' },
    { key: 'trial', label: 'En prueba' }
  ];

  /** Clubes que no reciben reservas hoy. */
  inactiveCount(): number {
    const st = this.stats();
    return st ? Math.max(0, st.total_clubs - st.active_clubs) : 0;
  }

  setStatus(status: string): void {
    this.selectedStatus = status;
    this.loadClubs();
  }

  confirmSuspend(): void {
    const club = this.suspendingClub();
    this.suspendingClub.set(null);
    if (club) this.togglePower(club);
  }

  searchQuery = '';
  selectedStatus = 'all';

  // Create form state
  createForm: SuperadminClubCreate = {
    name: '',
    slug: '',
    timezone: 'America/Bogota',
    currency: 'COP',
    subscription_status: 'active',
    is_published: true,
    address: '',
    phone: '',
    email: '',
    admin_user_email: '',
    admin_user_password: '',
    admin_user_name: ''
  };

  // Edit form state
  editForm: SuperadminClubUpdate = {
    name: '',
    slug: '',
    timezone: 'America/Bogota',
    subscription_status: 'active',
    is_published: true,
    address: '',
    phone: '',
    email: ''
  };

  // Member assignment form
  memberForm = {
    email: '',
    role: 'admin',
    password: '',
    fullName: ''
  };

  ngOnInit(): void {
    this.loadAllData();
  }

  loadAllData(): void {
    this.loadStats();
    this.loadClubs();
  }

  loadStats(): void {
    this.superadminService.getStats().subscribe({
      next: (s) => this.stats.set(s),
      error: (e) => console.error('Error fetching superadmin stats', e)
    });
  }

  loadClubs(): void {
    this.superadminService.getClubs(this.searchQuery, this.selectedStatus).subscribe({
      next: (list) => this.clubs.set(list),
      error: (e) => console.error('Error fetching clubs', e)
    });
  }

  onSearchChange(): void {
    this.loadClubs();
  }

  onNameChange(): void {
    if (!this.createForm.slug || this.createForm.slug === this.slugify(this.createForm.name.slice(0, -1))) {
      this.createForm.slug = this.slugify(this.createForm.name);
    }
  }

  slugify(text: string): string {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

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

  openCreateModal(): void {
    this.modalError.set(null);
    this.createForm = {
      name: '',
      slug: '',
      timezone: 'America/Bogota',
      currency: 'COP',
      subscription_status: 'active',
      is_published: true,
      address: '',
      phone: '',
      email: '',
      admin_user_email: '',
      admin_user_password: '',
      admin_user_name: ''
    };
    this.showCreateModal.set(true);
  }

  submitCreateClub(): void {
    if (!this.createForm.name?.trim() || !this.createForm.slug?.trim()) {
      this.modalError.set('El nombre y el slug del club son campos obligatorios.');
      return;
    }
    this.modalError.set(null);
    this.isSubmitting.set(true);

    const payload: SuperadminClubCreate = {
      name: this.createForm.name.trim(),
      slug: this.slugify(this.createForm.slug),
      timezone: this.createForm.timezone?.trim() || 'America/Bogota',
      currency: this.createForm.currency?.trim() || 'COP',
      subscription_status: this.createForm.subscription_status || 'active',
      is_published: !!this.createForm.is_published,
      address: this.createForm.address?.trim() || undefined,
      phone: this.createForm.phone?.trim() || undefined,
      email: this.createForm.email?.trim() || undefined,
      admin_user_email: this.createForm.admin_user_email?.trim() || undefined,
      admin_user_password: this.createForm.admin_user_password?.trim() || undefined,
      admin_user_name: this.createForm.admin_user_name?.trim() || undefined
    };

    this.superadminService.createClub(payload).subscribe({
      next: (created) => {
        this.isSubmitting.set(false);
        this.modalError.set(null);
        this.showCreateModal.set(false);
        this.feedbackMessage.set(`Club '${created.name}' creado exitosamente con slug /c/${created.slug}.`);
        this.loadAllData();
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.modalError.set(this.extractErrorMessage(err));
      }
    });
  }

  openEditModal(club: SuperadminClub): void {
    this.modalError.set(null);
    this.editingClub.set(club);
    this.editForm = {
      name: club.name,
      slug: club.slug,
      timezone: club.timezone,
      subscription_status: club.subscription_status,
      is_published: club.is_published,
      address: club.address ?? '',
      phone: club.phone ?? '',
      email: club.email ?? ''
    };
  }

  submitEditClub(): void {
    const club = this.editingClub();
    if (!club) return;
    this.modalError.set(null);
    this.isSubmitting.set(true);

    const payload: SuperadminClubUpdate = {
      name: this.editForm.name?.trim() || undefined,
      slug: this.editForm.slug ? this.slugify(this.editForm.slug) : undefined,
      timezone: this.editForm.timezone?.trim() || undefined,
      subscription_status: this.editForm.subscription_status,
      is_published: this.editForm.is_published,
      address: this.editForm.address?.trim() || undefined,
      phone: this.editForm.phone?.trim() || undefined,
      email: this.editForm.email?.trim() || undefined
    };

    this.superadminService.updateClub(club.id, payload).subscribe({
      next: (updated) => {
        this.isSubmitting.set(false);
        this.modalError.set(null);
        this.editingClub.set(null);
        this.feedbackMessage.set(`Club '${updated.name}' actualizado correctamente.`);
        this.loadAllData();
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.modalError.set(this.extractErrorMessage(err));
      }
    });
  }

  togglePower(club: SuperadminClub): void {
    this.superadminService.togglePower(club.id).subscribe({
      next: (updated) => {
        const isNowOn = this.isClubOnline(updated);
        this.feedbackMessage.set(
          isNowOn
            ? `Activamos ${club.name}: ya aparece en el directorio y recibe reservas.`
            : `Suspendimos ${club.name}: no aparece en el directorio ni recibe reservas.`
        );
        this.loadClubs();
        this.loadStats();
      },
      error: (err) => {
        this.feedbackMessage.set(this.extractErrorMessage(err));
      }
    });
  }

  isClubOnline(club: SuperadminClub): boolean {
    return club.is_published && (club.subscription_status === 'active' || club.subscription_status === 'trial');
  }

  openMemberModal(club: SuperadminClub): void {
    this.modalError.set(null);
    this.managingMemberClub.set(club);
    this.memberForm = {
      email: '',
      role: 'admin',
      password: '',
      fullName: ''
    };
  }

  submitAssignMember(): void {
    const club = this.managingMemberClub();
    if (!club || !this.memberForm.email?.trim()) return;
    this.modalError.set(null);
    this.isSubmitting.set(true);

    this.superadminService
      .addMember(
        club.id,
        this.memberForm.email.trim(),
        this.memberForm.role,
        this.memberForm.password?.trim() || undefined,
        this.memberForm.fullName?.trim() || undefined
      )
      .subscribe({
        next: (res) => {
          this.isSubmitting.set(false);
          this.modalError.set(null);
          this.managingMemberClub.set(null);
          this.feedbackMessage.set(
            `Rol '${res.role}' asignado exitosamente a ${res.user_email} en ${club.name}.`
          );
          this.loadClubs();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.modalError.set(this.extractErrorMessage(err));
        }
      });
  }

  openDeleteModal(club: SuperadminClub): void {
    this.modalError.set(null);
    this.hardDelete = false;
    this.deleteConfirmText = '';
    this.deletingClub.set(club);
  }

  confirmDeleteClub(): void {
    const club = this.deletingClub();
    if (!club) return;
    this.modalError.set(null);
    this.isSubmitting.set(true);

    this.superadminService.deleteClub(club.id, this.hardDelete).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.deletingClub.set(null);
        this.feedbackMessage.set(
          `Club '${club.name}' eliminado exitosamente de la plataforma.`
        );
        this.loadClubs();
        this.loadStats();
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.modalError.set(this.extractErrorMessage(err));
      }
    });
  }

  logout(): void {
    this.authStore.clearSession();
    this.router.navigate(['/auth/login-superadmin']);
  }
}
