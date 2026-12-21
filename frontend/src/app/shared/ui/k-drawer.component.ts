import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, input, output, viewChild } from '@angular/core';
import { KIconComponent } from './k-icon.component';

let nextId = 0;

/**
 * Panel de detalle y formularios del panel del club.
 * Celular: pantalla completa con flecha para volver. Escritorio: panel lateral sobre la agenda.
 * Se pinta con @if desde quien lo abre; Escape y el fondo lo cierran.
 */
@Component({
  selector: 'k-drawer',
  standalone: true,
  imports: [KIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fixed inset-0 z-50 bg-ink/50 lg:flex lg:justify-end" (click)="onScrim($event)">
      <section
        #panel
        class="flex h-full w-full flex-col bg-surface outline-none lg:bg-surface-raised"
        [class]="wide() ? 'lg:max-w-[480px]' : 'lg:max-w-[440px]'"
        role="dialog"
        aria-modal="true"
        tabindex="-1"
        [attr.aria-labelledby]="titleId"
        (keydown.escape)="closed.emit()"
      >
        <header class="flex items-center gap-3 border-b border-line bg-surface-raised px-4 py-3 lg:border-b-0 lg:px-6 lg:pt-5">
          <button type="button" class="k-btn k-btn--ghost k-btn--icon -ml-2 text-ink lg:hidden" aria-label="Volver" (click)="closed.emit()">
            <k-icon name="arrow-left" />
          </button>
          <h2 [id]="titleId" class="m-0 flex-1 font-display text-display-md uppercase">{{ title() }}</h2>
          <button type="button" class="k-btn k-btn--secondary k-btn--icon" aria-label="Cerrar" (click)="closed.emit()">
            <k-icon name="close" />
          </button>
        </header>
        <div class="flex-1 overflow-y-auto px-4 pb-6 pt-4 lg:px-6"><ng-content /></div>
        <div class="border-t border-line bg-surface-raised p-3 lg:p-4 empty:hidden lg:px-6"><ng-content select="[footer]" /></div>
      </section>
    </div>
  `
})
export class KDrawerComponent implements AfterViewInit, OnDestroy {
  readonly title = input.required<string>();
  readonly wide = input(false);
  readonly closed = output<void>();

  protected readonly titleId = `k-drawer-title-${nextId++}`;
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private previouslyFocused: Element | null = null;

  ngAfterViewInit(): void {
    this.previouslyFocused = document.activeElement;
    this.panel().nativeElement.focus();
  }

  ngOnDestroy(): void {
    (this.previouslyFocused as HTMLElement | null)?.focus?.();
  }

  protected onScrim(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closed.emit();
  }
}
