import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { PolygonShape, PublicClubLayout, PublicSlot, RectShape, Shape } from '../../models/public.models';
import { courtParts, fitCourtTitle } from '../../../../shared/format';
import { areaIcon } from '../../../../shared/area-icons';
import { courtLinesPath } from '../../../../shared/court-lines';
import { KSvgIconComponent } from '../../../../shared/ui/k-svg-icon.component';
import { KIconComponent } from '../../../../shared/ui/k-icon.component';

type CourtView = 'selected' | 'available' | 'unavailable';

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Plano del club: cada cancha es un bloque que se puede elegir. Estado = relleno + borde + texto. */
@Component({
  selector: 'app-court-map',
  standalone: true,
  imports: [KIconComponent, KSvgIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-3">
      <div class="relative overflow-hidden rounded-lg border border-line bg-surface-sunken">
        <svg
          class="block h-auto w-full cursor-grab select-none active:cursor-grabbing"
          role="group"
          aria-label="Plano del club"
          [attr.viewBox]="viewBoxString()"
          (mousedown)="onMouseDown($event)"
          (mousemove)="onMouseMove($event)"
          (mouseup)="onMouseUp()"
          (mouseleave)="onMouseUp()"
          (touchstart)="onTouchStart($event)"
          (touchmove)="onTouchMove($event)"
          (touchend)="onTouchEnd()"
        >
          <g [attr.transform]="transformString()">
            @for (dec of layout()?.decorations || []; track dec.id || $index) {
              @let box = getDecorationShape(dec);
              @if (box) {
                <g class="pointer-events-none">
                  <rect
                    [attr.x]="box.x"
                    [attr.y]="box.y"
                    [attr.width]="box.w"
                    [attr.height]="box.h"
                    rx="10"
                    stroke-dasharray="6 4"
                    stroke-width="1.5"
                    style="fill: var(--surface-raised); stroke: var(--line-strong)"
                  />
                  @let ico = areaIcon(dec.label);
                  @if (ico && box.w >= 120) {
                    <g kSvgIcon style="color: var(--ink-muted)" [name]="ico" [x]="box.x + 14" [y]="box.y + box.h / 2 - 11" [size]="22" />
                  }
                  @for (line of decoLines(dec.label, box.w - (ico && box.w >= 120 ? 44 : 0)); track $index; let i = $index; let n = $count) {
                    <text
                      [attr.x]="box.x + box.w / 2 + (ico && box.w >= 120 ? 18 : 0)"
                      [attr.y]="box.y + box.h / 2 + (i - (n - 1) / 2) * 19"
                      text-anchor="middle"
                      dominant-baseline="middle"
                      font-size="16"
                      font-weight="600"
                      style="fill: var(--ink-muted); font-family: var(--font-sans)"
                    >
                      {{ line }}
                    </text>
                  }
                </g>
              }
            }

            @for (item of layout()?.courts || []; track item.court_id) {
              @let state = courtView(item.court_id);
              @let box = shapeBox(item.shape);
              @let parts = labelParts(item.label);
              @let fit = fitTitle(box, parts.title);
              @let size = fit.size;
              <g
                class="cursor-pointer outline-none"
                role="button"
                tabindex="0"
                [attr.aria-pressed]="state === 'selected'"
                [attr.aria-disabled]="state === 'unavailable'"
                [attr.aria-label]="ariaLabel(item.court_id, item.label, state)"
                (click)="selectCourt(item.court_id)"
                (keydown.enter)="selectCourt(item.court_id)"
                (keydown.space)="selectCourt(item.court_id); $event.preventDefault()"
              >
                @if (isRect(item.shape)) {
                  <rect
                    [attr.x]="item.shape.x"
                    [attr.y]="item.shape.y"
                    [attr.width]="item.shape.w"
                    [attr.height]="item.shape.h"
                    rx="14"
                    [attr.transform]="rotateAttr(item.shape)"
                    [attr.stroke-width]="state === 'selected' ? 5 : 3"
                    [style.fill]="fill(state)"
                    [style.stroke]="stroke(state)"
                  />
                  <path
                    [attr.d]="courtLines(item.shape.x, item.shape.y, item.shape.w, item.shape.h)"
                    [attr.transform]="rotateAttr(item.shape)"
                    fill="none"
                    stroke-width="2"
                    stroke-linejoin="round"
                    opacity="0.4"
                    [style.stroke]="stroke(state)"
                  />
                } @else if (isPolygon(item.shape)) {
                  <polygon
                    [attr.points]="getPointsString(item.shape.points)"
                    [attr.stroke-width]="state === 'selected' ? 5 : 3"
                    [style.fill]="fill(state)"
                    [style.stroke]="stroke(state)"
                  />
                }
                <text
                  class="pointer-events-none"
                  [attr.x]="box.x + box.w / 2"
                  [attr.y]="box.y + box.h / 2 - size * 0.1"
                  text-anchor="middle"
                  dominant-baseline="middle"
                  font-weight="700"
                  [attr.font-size]="size"
                  stroke-width="7"
                  stroke-linejoin="round"
                  [style.stroke]="fill(state)"
                  [style.fill]="textColor(state)"
                  style="paint-order: stroke; font-family: var(--font-display); text-transform: uppercase"
                >
                  @for (line of fit.lines; track $index) {
                    <tspan [attr.x]="box.x + box.w / 2" [attr.dy]="$index === 0 ? -(fit.lines.length - 1) * size * 0.55 : size * 1.1">{{ line }}</tspan>
                  }
                </text>
                @if (parts.detail || state !== 'available') {
                  <text
                    class="pointer-events-none"
                    [attr.x]="box.x + box.w / 2"
                    [attr.y]="box.y + box.h / 2 + size * 0.75 + (fit.lines.length - 1) * size * 0.55"
                    text-anchor="middle"
                    dominant-baseline="middle"
                    font-weight="600"
                    [attr.font-size]="size * 0.5"
                    [style.fill]="textColor(state)"
                    style="font-family: var(--font-sans)"
                  >
                    {{ state === 'selected' ? 'Elegida' : state === 'unavailable' ? 'No disponible' : parts.detail }}
                  </text>
                }
              </g>
            }
          </g>
        </svg>
      </div>

      <div class="flex items-center justify-between gap-3">
        <ul class="m-0 flex list-none flex-wrap gap-x-4 gap-y-2 p-0 text-label text-ink-muted" aria-label="Leyenda del plano">
          <li class="flex items-center gap-2">
            <span class="size-4 rounded-sm border-2 border-ink bg-accent-300"></span> Elegida
          </li>
          <li class="flex items-center gap-2">
            <span class="size-4 rounded-sm border-2 border-brand-600 bg-brand-50"></span> Libre
          </li>
          <li class="flex items-center gap-2">
            <span class="size-4 rounded-sm border-2 border-line-strong bg-surface-sunken"></span> Otro deporte u ocupada
          </li>
        </ul>
        <div class="flex shrink-0 gap-2">
          <button type="button" class="k-btn k-btn--secondary k-btn--icon" aria-label="Acercar plano" (click)="zoomIn()">
            <k-icon name="plus" />
          </button>
          <button type="button" class="k-btn k-btn--secondary k-btn--icon" aria-label="Alejar plano" (click)="zoomOut()">
            <k-icon name="minus" />
          </button>
        </div>
      </div>
    </div>
  `
})
export class CourtMapComponent {
  readonly layout = input<PublicClubLayout | null>(null);
  readonly slots = input<PublicSlot[]>([]);
  readonly selectedCourtId = input<string | null>(null);
  readonly courtSelect = output<string>();

  readonly scale = signal<number>(1);
  readonly panX = signal<number>(0);
  readonly panY = signal<number>(0);

  private isDragging = false;
  private startX = 0;
  private startY = 0;

  readonly viewBoxString = computed(() => {
    const l = this.layout();
    return `0 0 ${l?.view_box_w || 1000} ${l?.view_box_h || 1000}`;
  });

  readonly transformString = computed(() => `translate(${this.panX()}, ${this.panY()}) scale(${this.scale()})`);

  isRect(shape: Shape): shape is RectShape {
    return shape?.kind === 'rect';
  }

  isPolygon(shape: Shape): shape is PolygonShape {
    return shape?.kind === 'polygon';
  }

  getPointsString(points: [number, number][]): string {
    return points.map(([x, y]) => `${x},${y}`).join(' ');
  }

  shapeBox(shape: Shape): Box {
    if (shape.kind === 'rect') return { x: shape.x, y: shape.y, w: shape.w, h: shape.h };
    const xs = shape.points.map((p) => p[0]);
    const ys = shape.points.map((p) => p[1]);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  }

  readonly areaIcon = areaIcon;
  readonly courtLines = courtLinesPath;

  /** Ajusta el nombre a su bloque: una línea si cabe, o dos con letra menor, sin salirse. */
  fitTitle(box: Box, text: string): { lines: string[]; size: number } {
    return fitCourtTitle(text, box.w, box.h, 64);
  }

  /** Parte la etiqueta de un área (recepción, parqueadero…) en líneas que quepan en su caja. */
  decoLines(label: string | null | undefined, width: number): string[] {
    const max = Math.max(6, Math.floor((width * 0.92) / 8.3));
    const lines: string[] = [];
    let current = '';
    for (const word of (label ?? '').split(/\s+/).filter(Boolean)) {
      const next = current ? `${current} ${word}` : word;
      if (next.length > max && current) {
        lines.push(current);
        current = word;
      } else {
        current = next;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  rotateAttr(shape: RectShape): string | null {
    const r = shape.rotation || 0;
    return r ? `rotate(${r} ${shape.x + shape.w / 2} ${shape.y + shape.h / 2})` : null;
  }

  labelParts(label?: string | null): { title: string; detail: string } {
    return courtParts(label || 'Cancha');
  }

  getDecorationShape(dec: any): Box | null {
    if (dec?.shape && typeof dec.shape.x === 'number') {
      return { x: dec.shape.x, y: dec.shape.y, w: dec.shape.w || 200, h: dec.shape.h || 60 };
    }
    if (typeof dec?.x === 'number') {
      return { x: dec.x, y: dec.y, w: dec.w || 200, h: dec.h || 60 };
    }
    return null;
  }

  courtView(courtId: string): CourtView {
    const isAvailable = this.slots().some((s) => s.court_id === courtId && s.is_available);
    if (this.selectedCourtId() === courtId && isAvailable) return 'selected';
    return isAvailable ? 'available' : 'unavailable';
  }

  fill(state: CourtView): string {
    return state === 'selected' ? 'var(--accent-300)' : state === 'available' ? 'var(--brand-50)' : 'var(--surface-sunken)';
  }

  stroke(state: CourtView): string {
    return state === 'selected' ? 'var(--ink)' : state === 'available' ? 'var(--brand-600)' : 'var(--line-strong)';
  }

  textColor(state: CourtView): string {
    return state === 'unavailable' ? 'var(--ink-muted)' : 'var(--ink)';
  }

  ariaLabel(courtId: string, label: string | null | undefined, state: CourtView): string {
    const name = label || 'Cancha';
    if (state === 'selected') return `${name}, elegida`;
    if (state === 'available') return `${name}, libre`;
    return `${name}, no disponible`;
  }

  selectCourt(courtId: string): void {
    if (this.courtView(courtId) !== 'unavailable') this.courtSelect.emit(courtId);
  }

  zoomIn(): void {
    this.scale.update((s) => Math.min(2.5, +(s + 0.25).toFixed(2)));
  }

  zoomOut(): void {
    this.scale.update((s) => Math.max(0.75, +(s - 0.25).toFixed(2)));
    if (this.scale() <= 1) {
      this.panX.set(0);
      this.panY.set(0);
    }
  }

  onMouseDown(e: MouseEvent): void {
    if (e.button !== 0 || this.scale() <= 1) return;
    this.isDragging = true;
    this.startX = e.clientX - this.panX();
    this.startY = e.clientY - this.panY();
  }

  onMouseMove(e: MouseEvent): void {
    if (!this.isDragging) return;
    this.panX.set(e.clientX - this.startX);
    this.panY.set(e.clientY - this.startY);
  }

  onMouseUp(): void {
    this.isDragging = false;
  }

  onTouchStart(e: TouchEvent): void {
    if (e.touches.length !== 1 || this.scale() <= 1) return;
    this.isDragging = true;
    this.startX = e.touches[0].clientX - this.panX();
    this.startY = e.touches[0].clientY - this.panY();
  }

  onTouchMove(e: TouchEvent): void {
    if (!this.isDragging || e.touches.length !== 1) return;
    this.panX.set(e.touches[0].clientX - this.startX);
    this.panY.set(e.touches[0].clientY - this.startY);
  }

  onTouchEnd(): void {
    this.isDragging = false;
  }
}
