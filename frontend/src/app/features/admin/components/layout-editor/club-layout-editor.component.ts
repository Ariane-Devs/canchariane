import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  signal,
  viewChild
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminCourt, ClubLayout, CourtLayoutItem, DecorationItem } from '../../services/club-admin.service';
import { courtParts, fitCourtTitle } from '../../../../shared/format';
import { areaIcon } from '../../../../shared/area-icons';
import { courtLinesPath } from '../../../../shared/court-lines';
import { KSvgIconComponent } from '../../../../shared/ui/k-svg-icon.component';
import { KIconComponent } from '../../../../shared/ui/k-icon.component';
import { KModalComponent } from '../../../../shared/ui/k-modal.component';

interface DecoPreset {
  label: string;
  w: number;
  h: number;
}

type Selection = { kind: 'court'; id: string } | { kind: 'deco'; index: number } | null;
type Shape = { x: number; y: number; w: number; h: number; rotation?: number };

@Component({
  selector: 'app-club-layout-editor',
  standalone: true,
  imports: [FormsModule, KIconComponent, KModalComponent, KSvgIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="flex flex-col gap-3 lg:gap-4">
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" class="k-btn k-btn--secondary" (click)="openNewDecoModal()"><k-icon name="plus" /> Agregar área</button>
        <button type="button" class="k-btn k-btn--secondary" (click)="autoDistributeCourts()"><k-icon name="layout-grid" /> Acomodar canchas</button>
        <button type="button" class="k-btn k-btn--secondary" [disabled]="!selection()" (click)="rotateSelected()"><k-icon name="refresh" /> Girar</button>
        <button type="button" class="k-btn k-btn--secondary" [disabled]="selection()?.kind !== 'deco'" (click)="duplicateSelected()"><k-icon name="copy" /> Duplicar área</button>
        <button type="button" class="k-btn k-btn--danger" [disabled]="selection()?.kind !== 'deco'" (click)="deleteSelected()"><k-icon name="trash" /> Quitar área</button>
        <button type="button" class="k-btn k-btn--brand ml-auto" [disabled]="isSaving" (click)="onSave()"><k-icon name="check" /> {{ isSaving ? 'Guardando…' : 'Guardar plano' }}</button>
      </div>

      <div class="grid grid-cols-[minmax(0,1fr)] gap-3 lg:gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <section class="overflow-hidden rounded-lg border border-line bg-surface-raised" aria-label="Plano del club">
          <svg
            #plan
            class="block h-auto w-full touch-none select-none"
            [attr.viewBox]="'0 0 ' + layoutData.view_box_w + ' ' + layoutData.view_box_h"
            (pointermove)="onPointerMove($event)"
            (pointerup)="endDrag()"
            (pointercancel)="endDrag()"
            (pointerdown)="onBackgroundDown($event)"
          >
            <defs>
              <pattern id="plano-puntos" width="40" height="40" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1.6" style="fill: var(--line)" />
              </pattern>
            </defs>
            <rect data-bg x="0" y="0" [attr.width]="layoutData.view_box_w" [attr.height]="layoutData.view_box_h" fill="url(#plano-puntos)" />

            @for (deco of layoutData.decorations; track $index; let i = $index) {
              @let on = isSelected({ kind: 'deco', index: i });
              <g
                class="cursor-grab outline-none active:cursor-grabbing"
                role="button"
                tabindex="0"
                [attr.aria-label]="'Área ' + deco.label + (on ? ', seleccionada' : '')"
                [attr.aria-pressed]="on"
                [attr.transform]="rotateAttr(deco.shape)"
                (pointerdown)="startDrag($event, { kind: 'deco', index: i }, deco.shape)"
                (keydown)="onKey($event, { kind: 'deco', index: i }, deco.shape)"
                (focus)="select({ kind: 'deco', index: i })"
              >
                <rect
                  [attr.x]="deco.shape.x"
                  [attr.y]="deco.shape.y"
                  [attr.width]="deco.shape.w"
                  [attr.height]="deco.shape.h"
                  rx="10"
                  stroke-dasharray="6 4"
                  [attr.stroke-width]="on ? 4 : 2"
                  [style.fill]="'var(--surface-sunken)'"
                  [style.stroke]="on ? 'var(--ink)' : 'var(--line-strong)'"
                />
                @let ico = areaIcon(deco.label);
                @if (ico && deco.shape.w >= 120) {
                  <g kSvgIcon class="pointer-events-none" style="color: var(--ink-muted)" [name]="ico" [x]="deco.shape.x + 14" [y]="deco.shape.y + deco.shape.h / 2 - 11" [size]="22" />
                }
                @for (line of decoLines(deco.label, deco.shape.w - (ico && deco.shape.w >= 120 ? 44 : 0)); track $index; let li = $index; let n = $count) {
                  <text
                    class="pointer-events-none"
                    [attr.x]="deco.shape.x + deco.shape.w / 2 + (ico && deco.shape.w >= 120 ? 18 : 0)"
                    [attr.y]="deco.shape.y + deco.shape.h / 2 + (li - (n - 1) / 2) * 20"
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

            @for (item of layoutData.courts; track item.court_id) {
              @let court = getCourtById(item.court_id);
              @let on = isSelected({ kind: 'court', id: item.court_id });
              @let parts = labelParts(court?.name);
              @let fit = fitTitle(parts.title, item.shape.w, item.shape.h);
              <g
                class="cursor-grab outline-none active:cursor-grabbing"
                role="button"
                tabindex="0"
                [attr.aria-label]="(court?.name || 'Cancha') + (on ? ', seleccionada' : '')"
                [attr.aria-pressed]="on"
                (pointerdown)="startDrag($event, { kind: 'court', id: item.court_id }, item.shape)"
                (keydown)="onKey($event, { kind: 'court', id: item.court_id }, item.shape)"
                (focus)="select({ kind: 'court', id: item.court_id })"
              >
                <rect
                  [attr.x]="item.shape.x"
                  [attr.y]="item.shape.y"
                  [attr.width]="item.shape.w"
                  [attr.height]="item.shape.h"
                  rx="14"
                  [attr.transform]="rotateAttr(item.shape)"
                  [attr.stroke-width]="on ? 6 : 3"
                  [style.fill]="on ? 'var(--accent-300)' : 'var(--brand-50)'"
                  [style.stroke]="on ? 'var(--ink)' : 'var(--brand-600)'"
                />
                <path
                  class="pointer-events-none"
                  [attr.d]="courtLines(item.shape.x, item.shape.y, item.shape.w, item.shape.h)"
                  [attr.transform]="rotateAttr(item.shape)"
                  fill="none"
                  stroke-width="2"
                  stroke-linejoin="round"
                  opacity="0.4"
                  [style.stroke]="on ? 'var(--ink)' : 'var(--brand-600)'"
                />
                <text
                  class="pointer-events-none"
                  [attr.x]="item.shape.x + item.shape.w / 2"
                  [attr.y]="item.shape.y + item.shape.h / 2 - 8"
                  text-anchor="middle"
                  dominant-baseline="middle"
                  font-weight="700"
                  [attr.font-size]="fit.size"
                  stroke-width="7"
                  stroke-linejoin="round"
                  [style.stroke]="on ? 'var(--accent-300)' : 'var(--brand-50)'"
                  style="fill: var(--ink); paint-order: stroke; font-family: var(--font-display); text-transform: uppercase"
                >
                  @for (line of fit.lines; track $index) {
                    <tspan [attr.x]="item.shape.x + item.shape.w / 2" [attr.dy]="$index === 0 ? -(fit.lines.length - 1) * fit.size * 0.55 : fit.size * 1.1">{{ line }}</tspan>
                  }
                </text>
                @if (parts.detail) {
                  <text
                    class="pointer-events-none"
                    [attr.x]="item.shape.x + item.shape.w / 2"
                    [attr.y]="item.shape.y + item.shape.h / 2 + 24 + (fit.lines.length - 1) * fit.size * 0.55"
                    text-anchor="middle"
                    dominant-baseline="middle"
                    font-size="17"
                    font-weight="600"
                    style="fill: var(--ink); font-family: var(--font-sans)"
                  >
                    {{ parts.detail }}
                  </text>
                }
              </g>
            }

            @if (selectedShape(); as hs) {
              <g [attr.transform]="rotateAttr(hs)">
                @for (h of handles; track h.id) {
                  <g
                    class="outline-none"
                    [style.cursor]="h.cursor"
                    (pointerdown)="startResize($event, hs, h.sx, h.sy)"
                  >
                    <circle [attr.cx]="hs.x + h.sx * hs.w" [attr.cy]="hs.y + h.sy * hs.h" r="26" fill="transparent" />
                    <rect
                      [attr.x]="hs.x + h.sx * hs.w - 9"
                      [attr.y]="hs.y + h.sy * hs.h - 9"
                      width="18"
                      height="18"
                      rx="4"
                      stroke-width="3"
                      style="fill: var(--surface-raised); stroke: var(--ink)"
                    />
                  </g>
                }
              </g>
            }
          </svg>
        </section>

        <aside class="rounded-lg border border-line bg-surface-raised p-3 lg:p-5" aria-label="Editar el elemento seleccionado">
          @if (selectedShape(); as shape) {
            <h2 class="m-0 text-title font-bold">{{ selectionTitle() }}</h2>
            <p class="m-0 text-label text-ink-muted">{{ selection()?.kind === 'court' ? 'Cancha seleccionada' : 'Área del club seleccionada' }}</p>

            <div class="mt-3 lg:mt-4 flex flex-col gap-3 lg:gap-4">
              @if (selectedDeco(); as deco) {
                <div class="k-field">
                  <label class="k-label" for="pl-nombre">Nombre en el plano</label>
                  <input id="pl-nombre" name="plNombre" class="k-input" type="text" [(ngModel)]="deco.label" />
                </div>
              }
              <div class="grid grid-cols-2 gap-3">
                <div class="k-field">
                  <label class="k-label" for="pl-x">Posición X</label>
                  <input id="pl-x" name="plX" class="k-input min-w-0" type="number" min="0" step="10" [(ngModel)]="shape.x" />
                </div>
                <div class="k-field">
                  <label class="k-label" for="pl-y">Posición Y</label>
                  <input id="pl-y" name="plY" class="k-input min-w-0" type="number" min="0" step="10" [(ngModel)]="shape.y" />
                </div>
                <div class="k-field">
                  <label class="k-label" for="pl-w">Ancho</label>
                  <input id="pl-w" name="plW" class="k-input min-w-0" type="number" min="60" max="600" step="10" [(ngModel)]="shape.w" />
                </div>
                <div class="k-field">
                  <label class="k-label" for="pl-h">Alto</label>
                  <input id="pl-h" name="plH" class="k-input min-w-0" type="number" min="40" max="600" step="10" [(ngModel)]="shape.h" />
                </div>
              </div>
              <div class="k-field">
                <label class="k-label" for="pl-rot">Rotación</label>
                <select id="pl-rot" name="plRot" class="k-input" [(ngModel)]="shape.rotation">
                  @for (r of rotations; track r) { <option [ngValue]="r">{{ r }}°</option> }
                </select>
              </div>
              <p class="m-0 text-label text-ink-muted">Arrastra con el mouse o el dedo para mover y usa las esquinas para cambiar el tamaño. Con el teclado, usa las flechas.</p>
            </div>
          } @else {
            <h2 class="m-0 text-title font-bold">Plano del club</h2>
            <p class="mb-0 mt-2 text-body text-ink-muted">Toca una cancha o un área del plano para editarla. Los jugadores ven este plano al elegir su cancha.</p>
            <ul class="m-0 mt-3 lg:mt-4 flex list-none flex-col gap-2 p-0">
              @for (c of courts; track c.id) {
                <li><button type="button" class="k-btn k-btn--secondary w-full justify-start" (click)="select({ kind: 'court', id: c.id })">{{ c.name }}</button></li>
              }
            </ul>
          }
        </aside>
      </div>
    </div>

    @if (showAddModal()) {
      <k-modal title="Agregar un área" icon="plus" (closed)="showAddModal.set(false)">
        <p class="m-0">Elige un tipo o escribe el nombre. Después la acomodas en el plano.</p>
        <div class="mt-3 flex flex-wrap gap-2" role="group" aria-label="Tipos de área">
          @for (p of presets; track p.label) {
            <button type="button" class="k-chip min-h-10 lg:min-h-11 cursor-pointer border-0" (click)="applyPreset(p)">{{ p.label }}</button>
          }
        </div>
        <div class="k-field mt-3 text-left">
          <label class="k-label" for="pl-nuevo">Nombre del área</label>
          <input id="pl-nuevo" name="plNuevo" class="k-input" type="text" [(ngModel)]="newAreaLabel" />
        </div>
        <button actions type="button" class="k-btn k-btn--secondary" (click)="showAddModal.set(false)">Cancelar</button>
        <button actions type="button" class="k-btn k-btn--primary" [disabled]="!newAreaLabel.trim()" (click)="confirmAddDecoration()">Agregar al plano</button>
      </k-modal>
    }
  `
})
export class ClubLayoutEditorComponent implements OnChanges {
  @Input({ required: true }) courts: AdminCourt[] = [];
  @Input() initialLayout: ClubLayout | null = null;
  @Input() isSaving = false;
  @Output() saveLayout = new EventEmitter<ClubLayout>();

  private readonly plan = viewChild<ElementRef<SVGSVGElement>>('plan');

  readonly selection = signal<Selection>(null);
  readonly showAddModal = signal<boolean>(false);
  readonly rotations = [0, 45, 90, 135, 180];

  newAreaLabel = '';
  newAreaWidth = 220;
  newAreaHeight = 70;

  readonly presets: DecoPreset[] = [
    { label: 'Recepción', w: 240, h: 70 },
    { label: 'Cafetería y terraza', w: 250, h: 80 },
    { label: 'Vestuarios y duchas', w: 220, h: 70 },
    { label: 'Parqueadero', w: 260, h: 70 },
    { label: 'Baños', w: 140, h: 60 },
    { label: 'Gradas', w: 280, h: 50 },
    { label: 'Tienda', w: 180, h: 70 },
    { label: 'Zona de calentamiento', w: 220, h: 80 },
    { label: 'Zona verde', w: 200, h: 80 }
  ];

  layoutData: ClubLayout = {
    name: 'Planta Principal',
    view_box_w: 1000,
    view_box_h: 800,
    courts: [],
    decorations: [
      { label: 'Recepción y cafetería', shape: { kind: 'rect', x: 380, y: 30, w: 240, h: 70, rotation: 0 } },
      { label: 'Vestuarios y lockers', shape: { kind: 'rect', x: 60, y: 700, w: 250, h: 60, rotation: 0 } },
      { label: 'Parqueadero principal', shape: { kind: 'rect', x: 690, y: 700, w: 250, h: 60, rotation: 0 } }
    ]
  };

  private drag: { sel: Selection; shape: Shape; dx: number; dy: number } | null = null;
  private resize: { shape: Shape; sx: number; sy: number; x: number; y: number; w: number; h: number; rot: number } | null = null;

  readonly handles = [
    { id: 'nw', sx: 0, sy: 0, cursor: 'nwse-resize' },
    { id: 'ne', sx: 1, sy: 0, cursor: 'nesw-resize' },
    { id: 'sw', sx: 0, sy: 1, cursor: 'nesw-resize' },
    { id: 'se', sx: 1, sy: 1, cursor: 'nwse-resize' }
  ];
  private readonly MIN_SIZE = 40;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['initialLayout'] && this.initialLayout) {
      this.layoutData = {
        name: this.initialLayout.name || 'Planta Principal',
        view_box_w: this.initialLayout.view_box_w || 1000,
        view_box_h: this.initialLayout.view_box_h || 800,
        courts: (this.initialLayout.courts || []).map((c) => ({
          court_id: c.court_id,
          shape: {
            kind: 'rect',
            x: (c.shape as any)?.x ?? 50,
            y: (c.shape as any)?.y ?? 150,
            w: (c.shape as any)?.w ?? 160,
            h: (c.shape as any)?.h ?? 240,
            rotation: (c.shape as any)?.rotation ?? 0
          }
        })),
        decorations: this.initialLayout.decorations?.length
          ? this.initialLayout.decorations.map((d) => ({
              label: d.label,
              icon: d.icon,
              shape: {
                kind: 'rect',
                x: (d.shape as any)?.x ?? 50,
                y: (d.shape as any)?.y ?? 50,
                w: (d.shape as any)?.w ?? 200,
                h: (d.shape as any)?.h ?? 70,
                rotation: (d.shape as any)?.rotation ?? 0
              }
            }))
          : this.layoutData.decorations
      };
    }
    this.syncCourtsWithLayout();
  }

  /** Toda cancha del club debe tener un lugar en el plano. */
  syncCourtsWithLayout(): void {
    const existingIds = new Set(this.layoutData.courts.map((c) => c.court_id));
    let xOffset = 60;
    let yOffset = 150;
    for (const court of this.courts) {
      if (!existingIds.has(court.id)) {
        this.layoutData.courts.push({
          court_id: court.id,
          shape: { kind: 'rect', x: xOffset, y: yOffset, w: 160, h: 240, rotation: 0 }
        });
        xOffset += 190;
        if (xOffset > 800) {
          xOffset = 60;
          yOffset += 270;
        }
      }
    }
  }

  // ---------- Selección ----------
  select(sel: Selection): void {
    this.selection.set(sel);
  }

  isSelected(sel: Exclude<Selection, null>): boolean {
    const cur = this.selection();
    if (!cur || cur.kind !== sel.kind) return false;
    return cur.kind === 'court' ? cur.id === (sel as { id: string }).id : cur.index === (sel as { index: number }).index;
  }

  getCourtById(id: string): AdminCourt | undefined {
    return this.courts.find((c) => c.id === id);
  }

  selectedDeco(): DecorationItem | undefined {
    const sel = this.selection();
    return sel?.kind === 'deco' ? this.layoutData.decorations[sel.index] : undefined;
  }

  selectedShape(): Shape | undefined {
    const sel = this.selection();
    if (!sel) return undefined;
    if (sel.kind === 'deco') return this.layoutData.decorations[sel.index]?.shape;
    return this.layoutData.courts.find((c) => c.court_id === sel.id)?.shape;
  }

  selectionTitle(): string {
    const sel = this.selection();
    if (!sel) return '';
    if (sel.kind === 'deco') return this.layoutData.decorations[sel.index]?.label ?? 'Área';
    return this.getCourtById(sel.id)?.name ?? 'Cancha';
  }

  // ---------- Dibujo ----------
  labelParts(name?: string | null): { title: string; detail: string } {
    return courtParts(name || 'Cancha');
  }

  readonly areaIcon = areaIcon;
  readonly courtLines = courtLinesPath;

  fitTitle(title: string, w: number, h: number) {
    return fitCourtTitle(title, w, h);
  }

  rotateAttr(shape: Shape): string | null {
    const r = shape.rotation || 0;
    return r ? `rotate(${r} ${shape.x + shape.w / 2} ${shape.y + shape.h / 2})` : null;
  }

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

  // ---------- Arrastrar y mover ----------
  private toPlanPoint(ev: PointerEvent): { x: number; y: number } | null {
    const svg = this.plan()?.nativeElement;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = ev.clientX;
    pt.y = ev.clientY;
    const p = pt.matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  }

  startDrag(ev: PointerEvent, sel: Exclude<Selection, null>, shape: Shape): void {
    ev.stopPropagation();
    this.select(sel);
    const p = this.toPlanPoint(ev);
    if (!p) return;
    this.drag = { sel, shape, dx: p.x - shape.x, dy: p.y - shape.y };
    (ev.currentTarget as Element | null)?.setPointerCapture?.(ev.pointerId);
  }

  startResize(ev: PointerEvent, shape: Shape, sx: number, sy: number): void {
    ev.stopPropagation();
    this.resize = { shape, sx, sy, x: shape.x, y: shape.y, w: shape.w, h: shape.h, rot: shape.rotation || 0 };
    (ev.currentTarget as Element | null)?.setPointerCapture?.(ev.pointerId);
  }

  private resizeTo(ev: PointerEvent): void {
    const r = this.resize;
    const p = this.toPlanPoint(ev);
    if (!r || !p) return;
    const rad = (-r.rot * Math.PI) / 180;
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    // Punto del puntero en el marco de la figura (sin rotación).
    const lx = cx + (p.x - cx) * Math.cos(rad) - (p.y - cy) * Math.sin(rad);
    const ly = cy + (p.x - cx) * Math.sin(rad) + (p.y - cy) * Math.cos(rad);
    const snap = (v: number) => Math.round(v / 5) * 5;
    let left = r.x;
    let right = r.x + r.w;
    let top = r.y;
    let bottom = r.y + r.h;
    if (r.sx === 1) right = Math.max(left + this.MIN_SIZE, snap(lx));
    else left = Math.min(right - this.MIN_SIZE, snap(lx));
    if (r.sy === 1) bottom = Math.max(top + this.MIN_SIZE, snap(ly));
    else top = Math.min(bottom - this.MIN_SIZE, snap(ly));
    if (!r.rot) {
      left = Math.max(0, left);
      top = Math.max(0, top);
      right = Math.min(this.layoutData.view_box_w, right);
      bottom = Math.min(this.layoutData.view_box_h, bottom);
    }
    const w = right - left;
    const h = bottom - top;
    // La esquina opuesta debe quedarse quieta aunque la figura esté girada.
    const ox0 = r.sx === 1 ? r.x : r.x + r.w;
    const oy0 = r.sy === 1 ? r.y : r.y + r.h;
    const fwd = (r.rot * Math.PI) / 180;
    const rot = (x: number, y: number, ax: number, ay: number) => ({
      x: ax + (x - ax) * Math.cos(fwd) - (y - ay) * Math.sin(fwd),
      y: ay + (x - ax) * Math.sin(fwd) + (y - ay) * Math.cos(fwd)
    });
    const before = rot(ox0, oy0, cx, cy);
    const ox1 = r.sx === 1 ? left : right;
    const oy1 = r.sy === 1 ? top : bottom;
    const after = rot(ox1, oy1, left + w / 2, top + h / 2);
    const s = r.shape;
    s.w = w;
    s.h = h;
    s.x = left + (before.x - after.x);
    s.y = top + (before.y - after.y);
  }

  onPointerMove(ev: PointerEvent): void {
    if (this.resize) {
      this.resizeTo(ev);
      return;
    }
    if (!this.drag) return;
    const p = this.toPlanPoint(ev);
    if (!p) return;
    const { shape, dx, dy } = this.drag;
    shape.x = this.clamp(Math.round((p.x - dx) / 5) * 5, 0, this.layoutData.view_box_w - shape.w);
    shape.y = this.clamp(Math.round((p.y - dy) / 5) * 5, 0, this.layoutData.view_box_h - shape.h);
  }

  endDrag(): void {
    this.drag = null;
    this.resize = null;
  }

  onBackgroundDown(ev: PointerEvent): void {
    if ((ev.target as Element | null)?.hasAttribute('data-bg')) this.selection.set(null);
  }

  onKey(ev: KeyboardEvent, sel: Exclude<Selection, null>, shape: Shape): void {
    const step = ev.shiftKey ? 40 : 10;
    const move: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step]
    };
    const delta = move[ev.key];
    if (!delta) return;
    ev.preventDefault();
    this.select(sel);
    shape.x = this.clamp(shape.x + delta[0], 0, this.layoutData.view_box_w - shape.w);
    shape.y = this.clamp(shape.y + delta[1], 0, this.layoutData.view_box_h - shape.h);
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(Math.max(min, max), value));
  }

  // ---------- Acciones ----------
  rotateSelected(): void {
    const shape = this.selectedShape();
    if (!shape) return;
    const next = (shape.rotation || 0) + 45;
    shape.rotation = next > 180 ? 0 : next;
  }

  autoDistributeCourts(): void {
    const startX = 60;
    const startY = 140;
    const spacingX = 185;
    const spacingY = 270;
    this.layoutData.courts.forEach((item, index) => {
      item.shape.x = startX + (index % 5) * spacingX;
      item.shape.y = startY + Math.floor(index / 5) * spacingY;
      item.shape.w = 160;
      item.shape.h = 240;
      item.shape.rotation = 0;
    });
  }

  openNewDecoModal(): void {
    this.newAreaLabel = '';
    this.newAreaWidth = 220;
    this.newAreaHeight = 70;
    this.showAddModal.set(true);
  }

  applyPreset(preset: DecoPreset): void {
    this.newAreaLabel = preset.label;
    this.newAreaWidth = preset.w;
    this.newAreaHeight = preset.h;
  }

  confirmAddDecoration(): void {
    if (!this.newAreaLabel.trim()) return;
    const newX = 50 + ((this.layoutData.decorations.length * 40) % 600);
    this.layoutData.decorations.push({
      label: this.newAreaLabel.trim(),
      shape: { kind: 'rect', x: newX, y: 30, w: this.newAreaWidth, h: this.newAreaHeight, rotation: 0 }
    });
    this.showAddModal.set(false);
    this.select({ kind: 'deco', index: this.layoutData.decorations.length - 1 });
  }

  duplicateSelected(): void {
    const sel = this.selection();
    if (sel?.kind !== 'deco') return;
    const original = this.layoutData.decorations[sel.index];
    if (!original) return;
    this.layoutData.decorations.push({
      label: `${original.label} (copia)`,
      icon: original.icon,
      shape: {
        kind: 'rect',
        x: Math.min(850, original.shape.x + 30),
        y: Math.min(750, original.shape.y + 30),
        w: original.shape.w,
        h: original.shape.h,
        rotation: original.shape.rotation || 0
      }
    });
    this.select({ kind: 'deco', index: this.layoutData.decorations.length - 1 });
  }

  deleteSelected(): void {
    const sel = this.selection();
    if (sel?.kind !== 'deco') return;
    this.layoutData.decorations.splice(sel.index, 1);
    this.selection.set(null);
  }

  onSave(): void {
    this.saveLayout.emit(this.layoutData);
  }
}
