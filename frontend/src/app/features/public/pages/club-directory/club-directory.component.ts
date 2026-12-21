import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
  untracked
} from '@angular/core';
import { RouterLink } from '@angular/router';
import * as L from 'leaflet';
import { PublicBookingService } from '../../services/public-booking.service';
import { PublicClubSummary } from '../../models/public.models';
import {
  SportCategory,
  sportCategory,
  sportCategoryIcon,
  sportCategoryLabel,
  sportLabel
} from '../../../../shared/sports';
import { IconName } from '../../../../shared/ui/icons';
import { KIconComponent } from '../../../../shared/ui/k-icon.component';
import { KLogoComponent } from '../../../../shared/ui/k-logo.component';

type ViewMode = 'list' | 'map';
const ALL_CITIES = 'all';

interface CityOption {
  key: string;
  label: string;
}

interface SportChip {
  label: string;
  icon: IconName;
}

/** Vista inicial del mapa mientras no hay clubes con coordenadas. */
const DEFAULT_CENTER: [number, number] = [4.8133, -75.6961];
const DEFAULT_ZOOM = 12;

const cityKey = (city: string | null | undefined): string => (city ?? '').trim().toLowerCase();

const CATEGORY_ORDER: SportCategory[] = ['futbol', 'padel', 'tenis', 'pickleball', 'baloncesto', 'voleibol', 'squash', 'otro'];

@Component({
  selector: 'app-club-directory',
  standalone: true,
  imports: [RouterLink, KIconComponent, KLogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="flex min-h-screen flex-col bg-surface text-ink">
      <!-- Encabezado -->
      <header class="border-b border-line bg-surface-raised">
        <div class="mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between px-4 md:px-8">
          <a routerLink="/" aria-label="Kancha, inicio" class="rounded-md focus-visible:outline-3 focus-visible:outline-brand-600">
            <k-logo />
          </a>
          <nav aria-label="Principal" class="flex items-center gap-2">
            <a routerLink="/lookup" class="k-btn k-btn--ghost">Consultar reserva</a>
          </nav>
        </div>
      </header>

      <main class="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-3 px-4 py-4 md:gap-4 md:px-8 md:py-7">
        <!-- Título y búsqueda -->
        <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <h1 class="m-0 font-display text-display-lg uppercase md:text-display-xl">
            Canchas en
            <span class="text-brand-600">{{ cityLabel() }}</span>
          </h1>

          <label class="k-input flex h-12 items-center gap-2 text-ink-muted focus-within:outline-3 focus-within:outline-brand-600 lg:w-[380px]">
            <k-icon name="search" />
            <input
              type="search"
              class="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-muted"
              placeholder="Busca club, sector o dirección"
              aria-label="Buscar club, sector o dirección"
              [value]="searchQuery()"
              (input)="searchQuery.set($any($event.target).value)"
            />
          </label>
        </div>

        <!-- Ciudad: las opciones salen de las ciudades de los clubes -->
        @if (cityOptions().length > 2) {
        <div role="group" aria-label="Ciudad" class="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
          @for (city of cityOptions(); track city.key) {
            <button
              type="button"
              class="inline-flex min-h-10 lg:min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-body-strong"
              [class]="selectedCity() === city.key ? 'bg-brand-600 text-on-brand' : 'border border-line bg-surface-raised'"
              [attr.aria-pressed]="selectedCity() === city.key"
              (click)="selectCity(city.key)"
            >
              @if (selectedCity() === city.key) {
                <k-icon name="check" [size]="16" [strokeWidth]="3" />
              }
              {{ city.label }}
            </button>
          }
        </div>
        }

        <!-- Deportes -->
        @if (availableCategories().length > 0) {
          <div role="group" aria-label="Deporte" class="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
            <button
              type="button"
              class="inline-flex min-h-10 lg:min-h-11 shrink-0 items-center rounded-full px-4 text-body-strong"
              [class]="selectedSport() === 'all' ? 'bg-ink text-surface-raised' : 'border border-line bg-surface-raised'"
              [attr.aria-pressed]="selectedSport() === 'all'"
              (click)="selectedSport.set('all')"
            >
              Todos
            </button>
            @for (category of availableCategories(); track category) {
              <button
                type="button"
                class="inline-flex min-h-10 lg:min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-body-strong"
                [class]="selectedSport() === category ? 'bg-ink text-surface-raised' : 'border border-line bg-surface-raised'"
                [attr.aria-pressed]="selectedSport() === category"
                (click)="selectedSport.set(category)"
              >
                <k-icon [name]="categoryIcon(category)" [size]="16" />
                {{ categoryLabel(category) }}
              </button>
            }
          </div>
        }

        <!-- Conteo y vista (celular) -->
        <div class="flex items-center justify-between gap-3">
          <p class="m-0 text-body text-ink-muted" aria-live="polite">
            @if (isLoading()) {
              Buscando clubes…
            } @else if (!hasError()) {
              {{ clubCountLabel() }}
            }
          </p>
          <div role="tablist" aria-label="Vista" class="flex rounded-full bg-surface-sunken p-[3px] lg:hidden">
            <button
              type="button"
              role="tab"
              class="inline-flex min-h-10 lg:min-h-11 items-center gap-1.5 rounded-full px-4 text-label"
              [class]="viewMode() === 'list' ? 'bg-surface-raised' : 'text-ink-muted'"
              [attr.aria-selected]="viewMode() === 'list'"
              (click)="setViewMode('list')"
            >
              <k-icon name="list" [size]="16" /> Lista
            </button>
            <button
              type="button"
              role="tab"
              class="inline-flex min-h-10 lg:min-h-11 items-center gap-1.5 rounded-full px-4 text-label"
              [class]="viewMode() === 'map' ? 'bg-surface-raised' : 'text-ink-muted'"
              [attr.aria-selected]="viewMode() === 'map'"
              (click)="setViewMode('map')"
            >
              <k-icon name="map" [size]="16" /> Mapa
            </button>
          </div>
        </div>

        <div class="grid grid-cols-[minmax(0,1fr)] gap-3 lg:gap-4 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start">
          <!-- Lista de clubes -->
          <section aria-label="Clubes" class="lg:block" [class.hidden]="viewMode() === 'map'">
            <div class="flex flex-col gap-3">
              @if (isLoading()) {
                <div role="status" class="flex items-center gap-2 text-body text-ink-muted">
                  <k-icon name="refresh" [size]="18" /> Buscando clubes…
                </div>
                @for (n of skeletons; track n) {
                  <div class="k-club" aria-hidden="true">
                    <div class="k-club__head">
                      <div class="size-12 shrink-0 animate-pulse rounded-md bg-surface-sunken"></div>
                      <div class="flex flex-1 flex-col gap-2">
                        <div class="h-5 w-3/4 animate-pulse rounded-md bg-surface-sunken"></div>
                        <div class="h-4 w-1/2 animate-pulse rounded-md bg-surface-sunken"></div>
                      </div>
                    </div>
                    <div class="h-7 w-2/3 animate-pulse rounded-full bg-surface-sunken"></div>
                    <div class="h-11 animate-pulse rounded-md bg-surface-sunken"></div>
                  </div>
                }
              } @else if (hasError()) {
                <div class="k-club items-center gap-3 py-4 lg:py-10 text-center">
                  <span class="flex size-14 items-center justify-center rounded-full bg-cancelada-bg text-cancelada-fg">
                    <k-icon name="wifi-off" [size]="28" />
                  </span>
                  <h2 class="m-0 text-title font-bold">No pudimos cargar los clubes</h2>
                  <p class="m-0 max-w-[250px] text-body text-ink-muted">Revisa tu conexión e inténtalo de nuevo.</p>
                  <button type="button" class="k-btn k-btn--brand w-full" (click)="loadClubs()">
                    <k-icon name="refresh" /> Reintentar
                  </button>
                </div>
              } @else if (filteredClubs().length === 0) {
                <div class="k-club items-center gap-3 py-4 lg:py-10 text-center">
                  <span class="flex size-14 items-center justify-center rounded-full bg-surface-sunken text-ink-muted">
                    <k-icon name="search" [size]="28" />
                  </span>
                  <h2 class="m-0 text-title font-bold">{{ emptyTitle() }}</h2>
                  <p class="m-0 max-w-[250px] text-body text-ink-muted">Prueba con otro filtro o busca en todas las ciudades.</p>
                  @if (selectedSport() !== 'all') {
                    <button type="button" class="k-btn k-btn--secondary w-full" (click)="selectedSport.set('all')">
                      Ver todos los deportes
                    </button>
                  }
                  @if (searchQuery().trim()) {
                    <button type="button" class="k-btn k-btn--secondary w-full" (click)="searchQuery.set('')">
                      Borrar búsqueda
                    </button>
                  }
                  @if (selectedCity() !== allCities) {
                    <button type="button" class="k-btn k-btn--ghost" (click)="selectCity(allCities)">
                      Buscar en todas las ciudades
                    </button>
                  }
                </div>
              } @else {
                @for (club of filteredClubs(); track club.id) {
                  <article class="k-club relative gap-2! p-3!" [class]="selectedClub()?.id === club.id ? 'border-brand-600! ring-1 ring-brand-600' : ''">
                    <div class="flex items-center gap-3">
                      @if (club.logo_url) {
                        <img [src]="club.logo_url" [alt]="'Logo de ' + club.name" class="size-11 shrink-0 rounded-md object-cover" />
                      } @else {
                        <div class="flex size-11 shrink-0 items-center justify-center rounded-md bg-ink text-label font-bold text-surface-raised" aria-hidden="true">{{ initials(club.name) }}</div>
                      }
                      <div class="flex min-w-0 flex-1 flex-col">
                        <h3 class="m-0 truncate text-body-lg font-semibold">{{ club.name }}</h3>
                        @if (clubPlace(club)) {
                          <span class="k-club__meta truncate">{{ clubPlace(club) }}</span>
                        }
                      </div>
                      <button
                        type="button"
                        class="k-btn k-btn--ghost k-btn--icon shrink-0 text-ink-muted"
                        [attr.aria-label]="'Ver ' + club.name + ' en el mapa'"
                        (click)="showOnMap(club)"
                      >
                        <k-icon name="pin" />
                      </button>
                    </div>

                    <div class="flex flex-wrap items-center justify-between gap-2">
                      @if (clubSports(club).length > 0) {
                        <ul class="k-club__sports m-0 min-w-0 list-none p-0" aria-label="Deportes">
                          @for (sport of clubSports(club); track sport.label) {
                            <li class="k-chip"><k-icon [name]="sport.icon" [size]="15" /> {{ sport.label }}</li>
                          }
                        </ul>
                      }
                      <a [routerLink]="['/c', club.slug]" [state]="{ fromHome: true }" class="k-btn k-btn--brand ml-auto">Ver horarios <k-icon name="arrow-right" [size]="18" /></a>
                    </div>
                  </article>
                }
              }
            </div>
          </section>

          <!-- Mapa -->
          <section aria-label="Mapa de clubes" class="relative lg:block" [class.hidden]="viewMode() === 'list'">
            <div
              class="relative h-[420px] overflow-hidden rounded-lg border border-line bg-surface-sunken lg:h-[560px]"
            >
              <div #mapContainer class="absolute inset-0 z-0"></div>

              <div class="absolute right-3 top-3 z-[1000] flex flex-col gap-2">
                <button type="button" class="k-btn k-btn--secondary k-btn--icon shadow-sm" aria-label="Acercar mapa" (click)="zoom(1)">
                  <k-icon name="plus" />
                </button>
                <button type="button" class="k-btn k-btn--secondary k-btn--icon shadow-sm" aria-label="Alejar mapa" (click)="zoom(-1)">
                  <k-icon name="minus" />
                </button>
              </div>

              @if (selectedClub(); as club) {
                <div class="k-club absolute inset-x-3 bottom-3 z-[1000] shadow-md" role="region" [attr.aria-label]="club.name">
                  <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                      <h3 class="k-club__name">{{ club.name }}</h3>
                      @if (clubPlace(club)) {
                        <span class="k-club__meta block truncate">{{ clubPlace(club) }}</span>
                      }
                    </div>
                    <button
                      type="button"
                      class="k-btn k-btn--ghost k-btn--icon -mr-2 -mt-2 text-ink-muted"
                      aria-label="Cerrar detalle del club"
                      (click)="selectedMapClub.set(null)"
                    >
                      <k-icon name="close" />
                    </button>
                  </div>
                  <div class="flex gap-2">
                    <a [href]="directionsUrl(club)" target="_blank" rel="noopener noreferrer" class="k-btn k-btn--secondary">
                      <k-icon name="navigation" [size]="18" /> Cómo llegar
                    </a>
                    <a [routerLink]="['/c', club.slug]" [state]="{ fromHome: true }" class="k-btn k-btn--primary flex-1">Ver horarios</a>
                  </div>
                </div>
              }
            </div>
          </section>
        </div>

        <!-- Preguntas frecuentes -->
        <section class="mx-auto mt-10 w-full max-w-2xl" aria-labelledby="faq-title">
          <h2 id="faq-title" class="mb-3 lg:mb-4 text-center font-display text-display-md uppercase">Preguntas frecuentes</h2>
          <div class="flex flex-col gap-2">
            @for (faq of faqs; track faq.id) {
              <div class="overflow-hidden rounded-lg border border-line bg-surface-raised">
                <button
                  type="button"
                  class="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2 text-left text-body-strong"
                  [attr.aria-expanded]="expandedFaq() === faq.id"
                  [attr.aria-controls]="'faq-' + faq.id"
                  (click)="toggleFaq(faq.id)"
                >
                  {{ faq.question }}
                  <k-icon [name]="expandedFaq() === faq.id ? 'chevron-up' : 'chevron-down'" />
                </button>
                @if (expandedFaq() === faq.id) {
                  <p [id]="'faq-' + faq.id" class="m-0 border-t border-line-subtle px-4 py-3 text-body text-ink-muted">{{ faq.answer }}</p>
                }
              </div>
            }
          </div>
        </section>
      </main>

      <footer class="border-t border-line bg-surface-raised">
        <div class="mx-auto flex w-full max-w-[1280px] flex-col items-center justify-between gap-3 px-4 py-4 lg:py-6 text-label text-ink-muted md:flex-row md:px-8">
          <div class="flex flex-wrap items-center justify-center gap-x-2 gap-y-1"><span class="flex items-center gap-2"><k-logo [size]="20" [wordmark]="false" /> © 2026 Kancha · Pereira, Colombia</span>
          <span aria-hidden="true" class="max-sm:hidden">·</span>
        <a href="https://arianedevs.com" target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 text-label text-ink-muted hover:text-ink">Powered by <img src="/arianedevs-logo.svg" alt="ArianeDEVS" class="h-3.5 w-auto" /></a></div>
          <nav aria-label="Enlaces" class="flex items-center gap-1">
            <a routerLink="/lookup" class="k-btn k-btn--ghost">Consultar reserva</a>
          </nav>
        </div>
      </footer>
    </div>
  `
})
export class ClubDirectoryComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly bookingService = inject(PublicBookingService);

  @ViewChild('mapContainer') mapContainer?: ElementRef<HTMLDivElement>;

  readonly allCities = ALL_CITIES;
  readonly skeletons = [1, 2, 3];

  readonly clubs = signal<PublicClubSummary[]>([]);
  readonly isLoading = signal(true);
  readonly hasError = signal(false);
  readonly searchQuery = signal('');
  readonly selectedSport = signal<SportCategory | 'all'>('all');
  readonly viewMode = signal<ViewMode>('list');
  readonly selectedMapClub = signal<PublicClubSummary | null>(null);
  private readonly chosenCity = signal<string | null>(null);

  /** Ciudades que tienen clubes, de más a menos clubes; al final, ver todas. */
  readonly cityOptions = computed<CityOption[]>(() => {
    const groups = new Map<string, { label: string; count: number }>();
    for (const club of this.clubs()) {
      const key = cityKey(club.city);
      if (!key) continue;
      const group = groups.get(key);
      if (group) group.count++;
      else groups.set(key, { label: (club.city ?? '').trim(), count: 1 });
    }
    const cities = [...groups.entries()]
      .sort((a, b) => b[1].count - a[1].count || a[1].label.localeCompare(b[1].label, 'es'))
      .map(([key, g]) => ({ key, label: g.label }));
    return [...cities, { key: ALL_CITIES, label: 'Todas' }];
  });

  /** La ciudad elegida; mientras no elijan una, la que tiene más clubes. */
  readonly selectedCity = computed(() => {
    const options = this.cityOptions();
    const chosen = this.chosenCity();
    if (chosen && options.some((o) => o.key === chosen)) return chosen;
    return options[0].key;
  });
  readonly expandedFaq = signal<number | null>(null);

  private map?: L.Map;
  private markers: L.Marker[] = [];
  private fittedKey = '';

  readonly faqs = [
    {
      id: 1,
      question: '¿Cómo alquilar una cancha de fútbol o pádel en Pereira?',
      answer:
        'En Kancha puedes consultar la disponibilidad en tiempo real en Pereira, Dosquebradas y Santa Rosa de Cabal. Seleccionas el club, la cancha y la hora libre, y reservas al instante sin necesidad de llamadas.'
    },
    {
      id: 2,
      question: '¿Cuánto cuesta alquilar una cancha sintética en Pereira?',
      answer:
        'Los precios oscilan habitualmente entre $50.000 y $120.000 COP por hora dependiendo del tipo de cancha (fútbol 5, fútbol 7 o pádel), si cuenta con cubierta techada y el horario (diurno o nocturno con iluminación).'
    },
    {
      id: 3,
      question: '¿Hay canchas sintéticas techadas disponibles?',
      answer:
        'Sí, en Kancha puedes encontrar clubes con canchas techadas e iluminación profesional para jugar protegidos de la lluvia tanto en Pereira como en Dosquebradas.'
    },
    {
      id: 4,
      question: '¿Qué medios de pago reciben los clubes en Kancha?',
      answer:
        'Cada club ofrece opciones de pago cómodas, incluyendo transferencias por Nequi, Daviplata, Bancolombia o pago directo en la recepción del club.'
    },
    {
      id: 5,
      question: '¿Cómo puedo inscribir mi club de fútbol o pádel a Kancha?',
      answer:
        'Los clubes y administradores deportivos pueden unirse a Kancha para automatizar sus reservas y recibir pagos. Contáctanos y te contamos cómo unirte.'
    }
  ];

  readonly cityLabel = computed(() => {
    const key = this.selectedCity();
    return key === ALL_CITIES ? 'todas las ciudades' : (this.cityOptions().find((o) => o.key === key)?.label ?? '');
  });

  private readonly clubsInCity = computed(() => {
    const key = this.selectedCity();
    if (key === ALL_CITIES) return this.clubs();
    return this.clubs().filter((club) => cityKey(club.city) === key);
  });

  /** Centro de respaldo para clubes sin coordenadas: el promedio de los que sí las tienen. */
  private readonly fallbackCenter = computed<[number, number]>(() => {
    const located = this.clubsInCity().filter((c) => c.latitude != null && c.longitude != null);
    if (located.length === 0) return DEFAULT_CENTER;
    const lat = located.reduce((sum, c) => sum + (c.latitude as number), 0) / located.length;
    const lng = located.reduce((sum, c) => sum + (c.longitude as number), 0) / located.length;
    return [lat, lng];
  });

  /** Solo se ofrecen los deportes que existen en el municipio elegido. */
  readonly availableCategories = computed(() => {
    const found = new Set<SportCategory>();
    for (const club of this.clubsInCity()) {
      for (const sport of club.sports ?? []) found.add(sportCategory(sport));
    }
    return CATEGORY_ORDER.filter((category) => found.has(category));
  });

  readonly filteredClubs = computed(() => {
    const query = this.searchQuery().toLowerCase().trim();
    const sport = this.selectedSport();
    return this.clubsInCity().filter((club) => {
      const matchesSearch =
        !query ||
        [club.name, club.address, club.city].some((text) => (text ?? '').toLowerCase().includes(query));
      const matchesSport = sport === 'all' || (club.sports ?? []).some((s) => sportCategory(s) === sport);
      return matchesSearch && matchesSport;
    });
  });

  readonly selectedClub = computed(() => {
    const id = this.selectedMapClub()?.id;
    return this.filteredClubs().find((club) => club.id === id) ?? null;
  });

  readonly clubCountLabel = computed(() => {
    const total = this.filteredClubs().length;
    return `${total} ${total === 1 ? 'club' : 'clubes'} en ${this.cityLabel()}`;
  });

  readonly emptyTitle = computed(() => {
    const sport = this.selectedSport();
    const place = this.cityLabel();
    if (sport !== 'all') return `No hay canchas de ${sportCategoryLabel(sport).toLowerCase()} en ${place}`;
    if (this.searchQuery().trim()) return 'No encontramos clubes con esa búsqueda';
    return `Aún no hay clubes en ${place}`;
  });

  constructor() {
    effect(() => {
      const clubs = this.filteredClubs();
      const selectedId = this.selectedClub()?.id ?? null;
      untracked(() => this.refreshMarkers(clubs, selectedId));
    });
    effect(() => {
      this.viewMode();
      untracked(() =>
        setTimeout(() => {
          this.map?.invalidateSize();
          this.fitToClubs(this.filteredClubs(), true);
        }, 50)
      );
    });
  }

  ngOnInit(): void {
    this.loadClubs();
  }

  ngAfterViewInit(): void {
    this.initMap();
  }

  ngOnDestroy(): void {
    this.map?.remove();
    this.map = undefined;
  }

  @HostListener('window:resize')
  onResize(): void {
    this.map?.invalidateSize();
  }

  loadClubs(): void {
    this.isLoading.set(true);
    this.hasError.set(false);
    this.bookingService.listClubs().subscribe({
      next: (clubs) => {
        this.clubs.set(clubs);
        this.isLoading.set(false);
      },
      error: () => {
        this.hasError.set(true);
        this.isLoading.set(false);
      }
    });
  }

  setViewMode(mode: ViewMode): void {
    this.viewMode.set(mode);
  }

  selectCity(key: string): void {
    if (!this.cityOptions().some((o) => o.key === key)) return;
    this.chosenCity.set(key);
    this.selectedSport.set('all');
  }

  toggleFaq(id: number): void {
    this.expandedFaq.set(this.expandedFaq() === id ? null : id);
  }

  categoryLabel = sportCategoryLabel;
  categoryIcon = sportCategoryIcon;

  clubSports(club: PublicClubSummary): SportChip[] {
    const seen = new Set<string>();
    const chips: SportChip[] = [];
    for (const sport of club.sports ?? []) {
      const label = sportLabel(sport);
      if (seen.has(label)) continue;
      seen.add(label);
      chips.push({ label, icon: sportCategoryIcon(sportCategory(sport)) });
    }
    return chips;
  }

  clubPlace(club: PublicClubSummary): string {
    const address = (club.address || '')
      .replace(new RegExp(',?\\s*' + (club.city || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(,\\s*Risaralda)?\\s*$', 'i'), '')
      .replace(/,\s*Risaralda\s*$/i, '')
      .trim();
    return [club.city, address].filter((part) => !!part).join(' · ');
  }

  initials(name: string): string {
    const words = name.replace(/^\s*\[[^\]]*\]\s*/, '').trim().split(/\s+/).filter(Boolean);
    return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? 'K').slice(0, 2)).toUpperCase();
  }

  directionsUrl(club: PublicClubSummary): string {
    if (club.latitude != null && club.longitude != null) {
      return `https://www.google.com/maps/dir/?destination=${club.latitude},${club.longitude}`;
    }
    const query = encodeURIComponent(`${club.name}, ${club.address || club.city || ''}`);
    return `https://www.google.com/maps/search/?query=${query}`;
  }

  zoom(delta: 1 | -1): void {
    if (delta > 0) this.map?.zoomIn();
    else this.map?.zoomOut();
  }

  showOnMap(club: PublicClubSummary): void {
    this.viewMode.set('map');
    this.selectedMapClub.set(club);
    const center = this.fallbackCenter();
    this.map?.flyTo([club.latitude ?? center[0], club.longitude ?? center[1]], 16, { duration: 1 });
  }

  private initMap(): void {
    const container = this.mapContainer?.nativeElement;
    if (!container || this.map) return;
    this.map = L.map(container, { center: this.fallbackCenter(), zoom: DEFAULT_ZOOM, zoomControl: false });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19
    }).addTo(this.map);
    this.refreshMarkers(this.filteredClubs(), this.selectedClub()?.id ?? null);
    setTimeout(() => this.map?.invalidateSize(), 200);
  }

  private refreshMarkers(clubs: PublicClubSummary[], selectedId: string | null): void {
    if (!this.map) return;
    this.markers.forEach((marker) => marker.remove());
    this.markers = [];
    const center = this.fallbackCenter();

    for (const club of clubs) {
      const selected = club.id === selectedId;
      const label = document.createElement('span');
      label.className = 'k-pin__label';
      label.textContent = club.name;

      const marker = L.marker([club.latitude ?? center[0], club.longitude ?? center[1]], {
        icon: L.divIcon({
          className: selected ? 'k-pin k-pin--selected' : 'k-pin',
          html: label,
          iconSize: [0, 0],
          iconAnchor: [0, 0]
        }),
        title: club.name,
        keyboard: true,
        zIndexOffset: selected ? 1000 : 0
      }).addTo(this.map);

      marker.on('click', () => this.selectedMapClub.set(club));
      this.markers.push(marker);
    }

    this.fitToClubs(clubs, false);
  }

  /** Encuadra el mapa en los clubes visibles; solo cuando cambia el conjunto, no al seleccionar uno. */
  private fitToClubs(clubs: PublicClubSummary[], force: boolean): void {
    if (!this.map || clubs.length === 0) return;
    const key = clubs.map((club) => club.id).join(',');
    if (!force && key === this.fittedKey) return;
    this.fittedKey = key;
    const center = this.fallbackCenter();
    const points = clubs.map((club) => L.latLng(club.latitude ?? center[0], club.longitude ?? center[1]));
    this.map.fitBounds(L.latLngBounds(points), { padding: [80, 80], maxZoom: 15 });
  }
}
