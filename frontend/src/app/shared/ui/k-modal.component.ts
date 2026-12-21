import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, input, output, viewChild } from '@angular/core';
import { IconName } from './icons';
import { KIconComponent } from './k-icon.component';

let nextId = 0;

/** Ventana de confirmación. Se pinta con @if desde quien la abre; Escape y el fondo la cierran. */
@Component({
  selector: 'k-modal',
  standalone: true,
  imports: [KIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-3 lg:p-4" (click)="onScrim($event)">
      <div
        #panel
        class="k-modal outline-none"
        role="dialog"
        aria-modal="true"
        tabindex="-1"
        [attr.aria-labelledby]="titleId"
        (keydown.escape)="closed.emit()"
      >
        @if (icon(); as name) {
          <span class="flex size-14 items-center justify-center rounded-full" [class]="toneClass()">
            <k-icon [name]="name" [size]="28" />
          </span>
        }
        <h2 class="k-modal__title" [id]="titleId">{{ title() }}</h2>
        <div class="k-modal__body"><ng-content /></div>
        <div class="k-modal__actions"><ng-content select="[actions]" /></div>
      </div>
    </div>
  `
})
export class KModalComponent implements AfterViewInit, OnDestroy {
  readonly title = input.required<string>();
  readonly icon = input<IconName | null>(null);
  readonly tone = input<'info' | 'danger' | 'apartada'>('info');
  readonly closed = output<void>();

  protected readonly titleId = `k-modal-title-${nextId++}`;
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private previouslyFocused: Element | null = null;

  protected toneClass(): string {
    switch (this.tone()) {
      case 'danger':
        return 'bg-cancelada-bg text-cancelada-fg';
      case 'apartada':
        return 'bg-apartada-bg text-apartada-fg';
      default:
        return 'bg-brand-50 text-brand-800';
    }
  }

  ngAfterViewInit(): void {
    this.previouslyFocused = document.activeElement;
    const panel = this.panel().nativeElement;
    (panel.querySelector<HTMLElement>('[actions] button, [actions] a, button, a') ?? panel).focus();
  }

  ngOnDestroy(): void {
    (this.previouslyFocused as HTMLElement | null)?.focus?.();
  }

  protected onScrim(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closed.emit();
  }
}
