import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../../core/services/auth.service';
import { AuthStore } from '../../../../core/state/auth.store';

import { KIconComponent } from '../../../../shared/ui/k-icon.component';
import { KLogoComponent } from '../../../../shared/ui/k-logo.component';

@Component({
  selector: 'app-login-superadmin',
  standalone: true,
  imports: [FormsModule, RouterLink, KIconComponent, KLogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex min-h-screen flex-col items-center justify-center gap-4 lg:gap-6 bg-ink px-4 py-4 lg:py-10">
      <div class="flex items-center gap-3 text-on-brand">
        <k-logo [inverted]="true" />
        <span class="rounded-sm bg-accent-300 px-2 py-0.5 text-label font-bold text-ink">Consola</span>
      </div>

      <main class="w-full max-w-md rounded-xl bg-surface-raised p-4 lg:p-6 shadow-lg">
        <h1 class="m-0 font-display text-display-lg uppercase">Consola</h1>
        <p class="m-0 mt-1 text-body text-ink-muted">Gestiona los clubes de la plataforma.</p>

        <form class="mt-3 lg:mt-4 flex flex-col gap-3 lg:gap-4" (ngSubmit)="onLogin()">
          @if (errorMessage(); as msg) {
            <p class="k-alert k-alert--danger m-0" role="alert"><k-icon name="circle-alert" /> <span>{{ msg }}</span></p>
          }
          <div class="k-field">
            <label class="k-label" for="email">Correo</label>
            <input id="email" name="email" class="k-input" type="email" autocomplete="username" required [(ngModel)]="email" />
          </div>
          <div class="k-field">
            <label class="k-label" for="password">Contraseña</label>
            <div class="k-input flex items-center gap-2 focus-within:outline-3 focus-within:outline-brand-600">
              <input id="password" name="password" class="min-w-0 flex-1 bg-transparent outline-none" [type]="showPassword() ? 'text' : 'password'" autocomplete="current-password" required [(ngModel)]="password" />
              <button type="button" class="k-btn k-btn--ghost -mr-3" [attr.aria-pressed]="showPassword()" (click)="showPassword.set(!showPassword())">{{ showPassword() ? 'Ocultar' : 'Mostrar' }}</button>
            </div>
          </div>
          <button type="submit" class="k-btn k-btn--brand k-btn--lg" [disabled]="isLoading() || !email || !password">
            @if (isLoading()) { <k-icon name="refresh" class="animate-spin" /> Entrando… } @else { Entrar }
          </button>
        </form>

        <p class="mb-0 mt-3 lg:mt-4 flex items-center gap-2 text-body text-ink-muted"><k-icon name="lock" [size]="18" /> Acceso solo para el equipo de Kancha.</p>
        <p class="mb-0 mt-3 text-body text-ink-muted">¿Administras un club? <a routerLink="/auth/login" class="font-semibold text-brand-600 underline">Entra a tu club</a></p>
      </main>
    </div>
  `
})
export class LoginSuperadminComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  email = '';
  password = '';
  readonly isLoading = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly showPassword = signal<boolean>(false);

  ngOnInit(): void {
    // If already authenticated and superadmin, navigate to superadmin
    if (this.authStore.isAuthenticated() && this.authStore.isSuperadmin()) {
      this.router.navigate(['/superadmin']);
    }
  }

  onLogin(): void {
    if (!this.email || !this.password) return;

    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.authService
      .login({ email: this.email.trim(), password: this.password })
      .subscribe({
        next: (tokenRes) => {
          this.authStore.setAccessToken(tokenRes.access_token);

          this.authService.getMe().subscribe({
            next: (user) => {
              this.authStore.setCurrentUser(user);
              this.isLoading.set(false);

              if (user.is_superadmin) {
                const returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/superadmin';
                this.router.navigateByUrl(returnUrl);
              } else {
                // Not superadmin: revoke session and display explicit denial
                this.authStore.clearSession();
                this.errorMessage.set(
                  `La cuenta ${user.email} no tiene acceso a la consola. Si administras un club, entra por "Entra a tu club".`
                );
              }
            },
            error: () => {
              this.isLoading.set(false);
              this.errorMessage.set('No pudimos verificar tu acceso. Intenta de nuevo.');
            }
          });
        },
        error: (err) => {
          this.isLoading.set(false);
          const detail = err.error?.detail;
          this.errorMessage.set(
            typeof detail === 'string'
              ? detail
              : 'El correo o la contraseña no coinciden. Revisa e intenta otra vez.'
          );
        }
      });
  }
}
