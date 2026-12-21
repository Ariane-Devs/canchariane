import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ICONS, IconName } from './icons';

type Attrs = Record<string, string | number>;

/** Ícono Lucide para usar dentro de un <svg> (el plano). Se coloca con x, y y tamaño en unidades del plano. */
@Component({
  selector: 'g[kSvgIcon]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.transform]': 'transform()',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true'
  },
  template: `
    @for (node of nodes(); track $index) {
      @switch (node[0]) {
        @case ('path') { <svg:path [attr.d]="node[1]['d']" /> }
        @case ('circle') { <svg:circle [attr.cx]="node[1]['cx']" [attr.cy]="node[1]['cy']" [attr.r]="node[1]['r']" /> }
        @case ('rect') { <svg:rect [attr.x]="node[1]['x']" [attr.y]="node[1]['y']" [attr.width]="node[1]['width']" [attr.height]="node[1]['height']" [attr.rx]="node[1]['rx']" /> }
        @case ('line') { <svg:line [attr.x1]="node[1]['x1']" [attr.y1]="node[1]['y1']" [attr.x2]="node[1]['x2']" [attr.y2]="node[1]['y2']" /> }
        @case ('polyline') { <svg:polyline [attr.points]="node[1]['points']" /> }
        @case ('ellipse') { <svg:ellipse [attr.cx]="node[1]['cx']" [attr.cy]="node[1]['cy']" [attr.rx]="node[1]['rx']" [attr.ry]="node[1]['ry']" /> }
      }
    }
  `
})
export class KSvgIconComponent {
  readonly name = input.required<IconName>();
  readonly x = input(0);
  readonly y = input(0);
  readonly size = input(24);

  protected readonly nodes = computed(() => ICONS[this.name()] as unknown as [string, Attrs][]);
  protected readonly transform = computed(() => `translate(${this.x()} ${this.y()}) scale(${this.size() / 24})`);
}
