import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, input, output, signal } from '@angular/core';
import { KIconComponent } from '../../../../shared/ui/k-icon.component';

/** Cuenta regresiva del apartado (10 min). Muestra el tiempo como texto "9:42". */
@Component({
  selector: 'app-countdown-timer',
  standalone: true,
  imports: [KIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="k-countdown" role="timer" aria-label="Tiempo que queda para confirmar">
      <k-icon name="clock" [size]="20" />
      {{ formattedTime() }}
    </span>
  `
})
export class CountdownTimerComponent implements OnInit, OnDestroy {
  readonly expiresAt = input<string | null>(null);
  readonly expired = output<void>();

  private timerId: ReturnType<typeof setInterval> | null = null;
  readonly remainingSeconds = signal<number>(600);

  readonly formattedTime = computed(() => {
    const s = Math.max(0, this.remainingSeconds());
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  });

  ngOnInit(): void {
    this.updateRemaining();
    this.timerId = setInterval(() => this.updateRemaining(), 1000);
  }

  ngOnDestroy(): void {
    if (this.timerId) clearInterval(this.timerId);
  }

  private updateRemaining(): void {
    const exp = this.expiresAt();
    if (!exp) return;
    const diff = Math.floor((new Date(exp).getTime() - Date.now()) / 1000);
    if (diff <= 0) {
      this.remainingSeconds.set(0);
      if (this.timerId) clearInterval(this.timerId);
      this.expired.emit();
    } else {
      this.remainingSeconds.set(diff);
    }
  }
}
