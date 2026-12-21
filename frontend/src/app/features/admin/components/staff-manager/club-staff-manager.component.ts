import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClubStaffCreate, ClubStaffMember } from '../../services/club-admin.service';
import { initials } from '../../../../shared/format';
import { KDrawerComponent } from '../../../../shared/ui/k-drawer.component';
import { KIconComponent } from '../../../../shared/ui/k-icon.component';
import { KModalComponent } from '../../../../shared/ui/k-modal.component';

const ROLE_LABEL: Record<string, string> = { owner: 'Dueño', admin: 'Administrador', staff: 'Recepcionista' };

@Component({
  selector: 'app-club-staff-manager',
  standalone: true,
  imports: [NgTemplateOutlet, FormsModule, KDrawerComponent, KIconComponent, KModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="flex flex-col gap-3 lg:gap-4">
      <div class="flex items-center justify-between gap-3">
        <p class="m-0 text-body text-ink-muted">{{ staffList().length }} {{ staffList().length === 1 ? 'persona con acceso' : 'personas con acceso' }} al panel de este club.</p>
        <button type="button" class="k-btn k-btn--primary lg:hidden" (click)="openForm()"><k-icon name="plus" /> Agregar</button>
      </div>

      <div class="grid grid-cols-[minmax(0,1fr)] gap-3 lg:gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        @if (staffList().length === 0) {
          <div class="flex flex-col items-center gap-3 rounded-lg border border-line bg-surface-raised px-4 py-4 lg:py-10 text-center">
            <span class="flex size-14 items-center justify-center rounded-full bg-surface-sunken text-ink-muted"><k-icon name="users" [size]="28" /></span>
            <h2 class="m-0 text-title font-bold">Aún no hay personal</h2>
            <p class="m-0 max-w-[280px] text-body text-ink-muted">Agrega a quien atiende el mostrador para que pueda ver la agenda y crear reservas.</p>
          </div>
        } @else {
          <!-- Tabla (escritorio) -->
          <div class="hidden overflow-hidden rounded-lg border border-line bg-surface-raised lg:block">
            <table class="w-full border-collapse text-left">
              <thead>
                <tr class="border-b border-line text-label text-ink-muted">
                  <th scope="col" class="px-4 py-3 font-semibold">Persona</th>
                  <th scope="col" class="px-4 py-3 font-semibold">Rol</th>
                  <th scope="col" class="px-4 py-3 font-semibold">Correo</th>
                  <th scope="col" class="px-4 py-3 font-semibold">Estado</th>
                  <th scope="col" class="px-4 py-3"><span class="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                @for (m of staffList(); track m.id) {
                  <tr class="border-b border-line-subtle last:border-b-0">
                    <td class="px-4 py-3">
                      <span class="flex items-center gap-3">
                        <span class="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-label font-bold" aria-hidden="true">{{ initials(m.user_full_name) }}</span>
                        <span class="text-body-strong">{{ m.user_full_name }}</span>
                      </span>
                    </td>
                    <td class="px-4 py-3 text-body">{{ roleLabel(m.role) }}</td>
                    <td class="px-4 py-3 text-body text-ink-muted">{{ m.user_email }}</td>
                    <td class="px-4 py-3"><ng-container *ngTemplateOutlet="stateTag; context: { $implicit: m }" /></td>
                    <td class="px-4 py-3 text-right">
                      @if (m.role !== 'owner') {
                        <button type="button" class="k-btn k-btn--ghost text-cancelada-fg" [attr.aria-label]="'Quitar a ' + m.user_full_name" (click)="pendingRemoval.set(m)">Quitar</button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <!-- Tarjetas (celular) -->
          <ul class="m-0 flex list-none flex-col gap-3 p-0 lg:hidden">
            @for (m of staffList(); track m.id) {
              <li class="k-club">
                <div class="flex items-center gap-3">
                  <span class="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-label font-bold" aria-hidden="true">{{ initials(m.user_full_name) }}</span>
                  <div class="min-w-0 flex-1">
                    <p class="m-0 truncate text-body-lg font-semibold">{{ m.user_full_name }}</p>
                    <p class="m-0 truncate text-label text-ink-muted">{{ roleLabel(m.role) }} · {{ m.user_email }}</p>
                  </div>
                </div>
                <div class="flex items-center justify-between gap-3">
                  <ng-container *ngTemplateOutlet="stateTag; context: { $implicit: m }" />
                  @if (m.role !== 'owner') {
                    <button type="button" class="k-btn k-btn--danger" [attr.aria-label]="'Quitar a ' + m.user_full_name" (click)="pendingRemoval.set(m)">Quitar</button>
                  }
                </div>
              </li>
            }
          </ul>
        }

        @if (isDesktop()) {
          <aside class="rounded-lg border border-line bg-surface-raised p-4 lg:p-5 lg:sticky lg:top-6" aria-label="Agregar persona">
            <h2 class="m-0 text-title font-bold">Agregar a alguien</h2>
            <p class="m-0 text-label text-ink-muted">Entra al panel con su correo y la contraseña inicial que le des.</p>
            <ng-container *ngTemplateOutlet="staffForm" />
          </aside>
        }
      </div>
    </div>

    @if (showForm() && !isDesktop()) {
      <k-drawer title="Agregar a alguien" (closed)="showForm.set(false)">
        <p class="m-0 text-label text-ink-muted">Entra al panel con su correo y la contraseña inicial que le des.</p>
        <ng-container *ngTemplateOutlet="staffForm" />
      </k-drawer>
    }

    @if (pendingRemoval(); as m) {
      <k-modal title="¿Quitar a {{ m.user_full_name }}?" icon="users" tone="danger" (closed)="pendingRemoval.set(null)">
        Deja de tener acceso al panel de este club. Las reservas que ya creó se conservan.
        <button actions type="button" class="k-btn k-btn--secondary" (click)="pendingRemoval.set(null)">No, que siga</button>
        <button actions type="button" class="k-btn k-btn--danger" (click)="confirmRemoval(m)">Sí, quitar</button>
      </k-modal>
    }

    <ng-template #stateTag let-m>
      @if (m.is_active) {
        <span class="k-tag k-tag--pagado"><k-icon name="check" [size]="14" [strokeWidth]="2.4" /> Activo</span>
      } @else {
        <span class="k-tag k-tag--completada"><k-icon name="close" [size]="14" [strokeWidth]="2.4" /> Inactivo</span>
      }
    </ng-template>

    <ng-template #staffForm>
      <form class="mt-3 flex flex-col gap-3 lg:gap-4" (ngSubmit)="submitForm()">
        <div class="k-field">
          <label class="k-label" for="st-nombre">Nombre completo</label>
          <input id="st-nombre" name="stNombre" class="k-input" type="text" required autocomplete="off" placeholder="Ej: Esteban Mejía" [(ngModel)]="form.full_name" />
        </div>
        <div class="k-field">
          <label class="k-label" for="st-correo">Correo</label>
          <input id="st-correo" name="stCorreo" class="k-input" type="email" required autocomplete="off" placeholder="persona@correo.com" [(ngModel)]="form.email" />
        </div>
        <div class="k-field">
          <label class="k-label" for="st-celular">Celular (opcional)</label>
          <input id="st-celular" name="stCelular" class="k-input" type="tel" autocomplete="off" placeholder="300 123 4567" [(ngModel)]="form.phone" />
        </div>
        <div class="k-field">
          <label class="k-label" for="st-clave">Contraseña inicial</label>
          <input id="st-clave" name="stClave" class="k-input" type="text" required minlength="6" autocomplete="off" placeholder="Mínimo 6 caracteres" [(ngModel)]="form.password" />
          <span class="k-help">Compártela con la persona. Si ya tiene cuenta, se conserva su contraseña actual.</span>
        </div>

        <fieldset class="m-0 flex flex-col gap-2 border-0 p-0">
          <legend class="k-label mb-1 p-0">Rol</legend>
          <label
            class="flex cursor-pointer flex-col rounded-lg border-2 p-3 focus-within:outline-3 focus-within:outline-brand-600"
            [class]="form.role === 'staff' ? 'border-brand-600 bg-brand-50' : 'border-line bg-surface-raised'"
          >
            <input class="sr-only" type="radio" name="stRol" value="staff" [(ngModel)]="form.role" />
            <span class="text-body-strong">Recepcionista</span>
            <span class="text-label text-ink-muted">Ve la agenda, crea y gestiona reservas.</span>
          </label>
          <label
            class="flex cursor-pointer flex-col rounded-lg border-2 p-3 focus-within:outline-3 focus-within:outline-brand-600"
            [class]="form.role === 'admin' ? 'border-brand-600 bg-brand-50' : 'border-line bg-surface-raised'"
          >
            <input class="sr-only" type="radio" name="stRol" value="admin" [(ngModel)]="form.role" />
            <span class="text-body-strong">Administrador</span>
            <span class="text-label text-ink-muted">Todo lo anterior, más canchas, tarifas, horarios, personal y estadísticas.</span>
          </label>
        </fieldset>

        <button type="submit" class="k-btn k-btn--brand k-btn--lg" [disabled]="!canSubmit()"><k-icon name="plus" /> Agregar persona</button>
      </form>
    </ng-template>
  `
})
export class ClubStaffManagerComponent {
  readonly staffList = input.required<ClubStaffMember[]>();
  readonly saveStaff = output<ClubStaffCreate>();
  readonly deleteStaff = output<string>();

  readonly initials = initials;
  readonly showForm = signal(false);
  readonly isDesktop = signal(false);
  readonly pendingRemoval = signal<ClubStaffMember | null>(null);

  form: ClubStaffCreate = this.blank();

  constructor() {
    const query = window.matchMedia('(min-width: 1024px)');
    this.isDesktop.set(query.matches);
    const listener = (e: MediaQueryListEvent) => this.isDesktop.set(e.matches);
    query.addEventListener('change', listener);
    inject(DestroyRef).onDestroy(() => query.removeEventListener('change', listener));
  }

  private blank(): ClubStaffCreate {
    return { full_name: '', email: '', password: '', phone: '', role: 'staff' };
  }

  roleLabel(role: string): string {
    return ROLE_LABEL[role] ?? role;
  }

  openForm(): void {
    this.form = this.blank();
    this.showForm.set(true);
  }

  canSubmit(): boolean {
    return !!(this.form.full_name.trim() && this.form.email.trim() && (this.form.password ?? '').trim().length >= 6);
  }

  submitForm(): void {
    if (!this.canSubmit()) return;
    this.saveStaff.emit({ ...this.form });
    this.form = this.blank();
    this.showForm.set(false);
  }

  confirmRemoval(member: ClubStaffMember): void {
    this.pendingRemoval.set(null);
    this.deleteStaff.emit(member.id);
  }
}
