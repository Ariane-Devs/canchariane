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
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink, KIconComponent, KLogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen bg-surface text-ink">
      <header class="bg-brand-600 px-4 py-5 text-on-brand">
        <div class="mx-auto w-full max-w-md">
          <a routerLink="/" aria-label="Kancha, ir al directorio" class="inline-flex rounded-md"><k-logo [inverted]="true" /></a>
          <p class="m-0 mt-2 text-body text-on-brand-muted">Panel de clubes</p>
        </div>
      </header>

      <main class="mx-auto w-full max-w-md px-4 py-4 lg:py-6">
        <h1 class="m-0 font-display text-display-lg uppercase md:text-display-xl">Entra a tu club</h1>
        <p class="m-0 mt-1 text-body-lg text-ink-muted">Para administradores y recepcionistas.</p>
        @if (clubSlug()) {
          <p class="k-chip mt-3">Club: {{ clubSlug() }}</p>
        }

        <form class="mt-4 lg:mt-5 flex flex-col gap-3 lg:gap-4" (ngSubmit)="onLogin()">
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
          <button type="submit" class="k-btn k-btn--primary k-btn--lg" [disabled]="isLoading() || !email || !password">
            @if (isLoading()) { <k-icon name="refresh" class="animate-spin" /> Entrando… } @else { Entrar }
          </button>
        </form>

        <p class="mt-4 lg:mt-5 text-body text-ink-muted">¿Olvidaste tu contraseña? Pídele al administrador de tu club o al equipo de Kancha que te ayude a entrar.</p>
        <p class="m-0 text-body text-ink-muted">¿Buscas reservar una cancha? <a routerLink="/" class="font-semibold text-brand-600 underline">Ir al directorio</a></p>
      </main>
    </div>
  `
})
export class LoginComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  email = '';
  password = '';
  readonly clubSlug = signal<string | null>(null);
  readonly isLoading = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly showPassword = signal<boolean>(false);

  ngOnInit(): void {
    const qp = this.route.snapshot.queryParams;
    if (qp['club']) {
      this.clubSlug.set(qp['club']);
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

              // Route directly to Club Operations Dashboard
              const returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/admin';
              this.router.navigateByUrl(returnUrl);
            },
            error: () => {
              this.isLoading.set(false);
              this.router.navigate(['/admin']);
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
