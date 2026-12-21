import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { ICONS, IconName } from './icons';

/** Ícono decorativo. El significado siempre va en el texto que lo acompaña. */
@Component({
  selector: 'k-icon',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0', 'aria-hidden': 'true' },
  template: `<lucide-icon [img]="data()" [size]="size()" [strokeWidth]="strokeWidth()"></lucide-icon>`
})
export class KIconComponent {
  readonly name = input.required<IconName>();
  readonly size = input(20);
  readonly strokeWidth = input(2);
  protected readonly data = computed(() => ICONS[this.name()]);
}
