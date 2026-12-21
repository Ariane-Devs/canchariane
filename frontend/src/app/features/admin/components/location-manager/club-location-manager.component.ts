import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Input,
  OnDestroy,
  Output,
  EventEmitter,
  OnInit,
  ViewChild,
  inject,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import * as L from 'leaflet';
import { ClubAdminService, ClubBookingSettings } from '../../services/club-admin.service';
import { KIconComponent } from '../../../../shared/ui/k-icon.component';
import { initials } from '../../../../shared/format';

const CITIES = ['Pereira', 'Dosquebradas', 'Santa Rosa de Cabal'];

@Component({
  selector: 'app-club-location-manager',
  standalone: true,
  imports: [FormsModule, KIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="flex flex-col gap-3 lg:gap-4">
      <div class="flex justify-end">
        <button type="button" class="k-btn k-btn--brand" [disabled]="isSaving()" (click)="saveLocation()">
          <k-icon name="check" /> {{ isSaving() ? 'Guardando…' : 'Guardar cambios' }}
        </button>
      </div>

      @if (successMessage()) {
        <p class="k-alert k-alert--success m-0" role="status"><k-icon name="check" /> <span>{{ successMessage() }}</span></p>
      }
      @if (errorMessage()) {
        <p class="k-alert k-alert--danger m-0" role="alert"><k-icon name="circle-alert" /> <span>{{ errorMessage() }}</span></p>
      }

      <div class="grid grid-cols-[minmax(0,1fr)] gap-3 lg:gap-4 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start">
        <section class="flex flex-col gap-3 lg:gap-4 rounded-lg border border-line bg-surface-raised p-3 lg:p-5" aria-label="Datos de la sede">
          <div class="flex items-center gap-3">
            @if (logoUrl.trim() && !logoBroken()) {
              <img [src]="logoUrl.trim()" alt="Logo del club" class="size-16 shrink-0 rounded-md border border-line object-cover" (error)="logoBroken.set(true)" />
            } @else {
              <span class="flex size-16 shrink-0 items-center justify-center rounded-md bg-ink text-display-sm font-bold text-surface-raised" aria-hidden="true">{{ initialsOf(name) }}</span>
            }
            <p class="m-0 text-label text-ink-muted">Así se ve tu club en el portal de reservas.</p>
          </div>
          <div class="k-field">
            <label class="k-label" for="ub-nombre">Nombre del club</label>
            <input id="ub-nombre" name="ubNombre" class="k-input" type="text" autocomplete="off" maxlength="120" [(ngModel)]="name" />
          </div>
          <div class="k-field">
            <span class="k-label" id="ub-logo-etq">Logo del club</span>
            <div class="flex flex-wrap items-center gap-2" role="group" aria-labelledby="ub-logo-etq">
              <input #logoFile type="file" accept="image/png,image/jpeg,image/webp" class="sr-only" tabindex="-1" aria-hidden="true" (change)="onLogoPicked($event)" />
              <button type="button" class="k-btn k-btn--secondary" [disabled]="isUploadingLogo()" (click)="logoFile.click()">
                <k-icon name="upload" [size]="18" />
                {{ isUploadingLogo() ? 'Subiendo…' : logoUrl.trim() ? 'Cambiar imagen' : 'Subir imagen' }}
              </button>
              @if (logoUrl.trim()) {
                <button type="button" class="k-btn k-btn--ghost" [disabled]="isUploadingLogo()" (click)="removeLogo()">
                  <k-icon name="trash" [size]="18" /> Quitar logo
                </button>
              }
            </div>
            <span class="k-help">PNG, JPG o WebP, hasta 2 MB. Mejor si es cuadrada. Sin logo se usan las iniciales.</span>
            @if (logoError()) {
              <span class="k-help text-cancelada-fg" role="alert">{{ logoError() }}</span>
            }
            @if (logoUrl.trim() && logoBroken()) {
              <span class="k-help text-cancelada-fg" role="alert">No pudimos mostrar esa imagen. Sube otra.</span>
            }
          </div>
          <div class="k-field">
            <label class="k-label" for="ub-logo">…o pega el enlace de una imagen</label>
            <input id="ub-logo" name="ubLogo" class="k-input" type="text" inputmode="url" autocomplete="off" placeholder="https://…/logo.png" [(ngModel)]="logoUrl" (ngModelChange)="logoBroken.set(false)" />
          </div>
          <div class="k-field">
            <label class="k-label" for="ub-direccion">Dirección</label>
            <input id="ub-direccion" name="ubDireccion" class="k-input" type="text" autocomplete="off" placeholder="Ej: Vía Cerritos km 3" [(ngModel)]="address" />
          </div>
          <div class="k-field">
            <label class="k-label" for="ub-municipio">Municipio</label>
            <input id="ub-municipio" name="ubMunicipio" class="k-input" type="text" list="ub-municipios" autocomplete="off" maxlength="80" placeholder="Ej: Pereira" [(ngModel)]="city" />
            <datalist id="ub-municipios">
              @for (c of cityOptions(); track c) { <option [value]="c"></option> }
            </datalist>
          </div>
          <div class="k-field">
            <label class="k-label" for="ub-telefono">Teléfono del club</label>
            <input id="ub-telefono" name="ubTelefono" class="k-input" type="tel" autocomplete="off" placeholder="+57 310 987 6543" [(ngModel)]="phone" />
            <span class="k-help">Se usa para el botón "Escribir al club" del portal.</span>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="k-field">
              <label class="k-label" for="ub-lat">Latitud</label>
              <input id="ub-lat" name="ubLat" class="k-input min-w-0" type="number" step="0.000001" [(ngModel)]="latitude" (ngModelChange)="onCoordinateChange()" />
            </div>
            <div class="k-field">
              <label class="k-label" for="ub-lng">Longitud</label>
              <input id="ub-lng" name="ubLng" class="k-input min-w-0" type="number" step="0.000001" [(ngModel)]="longitude" (ngModelChange)="onCoordinateChange()" />
            </div>
          </div>

          <div class="flex flex-wrap gap-2">
            <button type="button" class="k-btn k-btn--secondary" [disabled]="isDetecting()" (click)="detectCurrentLocation()">
              <k-icon name="navigation" /> {{ isDetecting() ? 'Buscando…' : 'Usar mi ubicación' }}
            </button>
            <a class="k-btn k-btn--ghost" [href]="getDirectionsUrl()" target="_blank" rel="noopener noreferrer"><k-icon name="map" /> Ver en Google Maps</a>
          </div>
        </section>

        <section class="relative overflow-hidden rounded-lg border border-line bg-surface-sunken" aria-label="Mapa para ubicar la sede">
          <div #mapContainer class="relative z-0 h-[360px] w-full lg:h-[560px]"></div>
          <p class="absolute bottom-3 left-3 z-[1000] m-0 flex items-center gap-2 rounded-md bg-surface-raised px-3 py-2 text-label shadow-sm">
            <k-icon name="pin" [size]="16" /> Arrastra el pin hasta la entrada o toca el mapa
          </p>
        </section>
      </div>
    </div>
  `
})
export class ClubLocationManagerComponent implements OnInit, AfterViewInit, OnDestroy {
  @Input({ required: true }) clubId!: string;
  @Input() clubName = 'Mi club';
  @Input() initialAddress?: string | null;
  @Input() initialPhone?: string | null;
  @Output() clubUpdated = new EventEmitter<{ name: string; logo_url: string | null }>();

  private readonly adminService = inject(ClubAdminService);

  @ViewChild('mapContainer') mapContainer!: ElementRef<HTMLDivElement>;

  name = '';
  logoUrl = '';
  readonly logoBroken = signal<boolean>(false);
  readonly isUploadingLogo = signal<boolean>(false);
  readonly logoError = signal<string>('');
  address = '';
  city = 'Pereira';
  phone = '';
  latitude = 4.8085;
  longitude = -75.7142;

  readonly isSaving = signal<boolean>(false);
  readonly isDetecting = signal<boolean>(false);
  readonly successMessage = signal<string>('');
  readonly errorMessage = signal<string>('');

  onLogoPicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.logoError.set('');
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      this.logoError.set('Sube una imagen PNG, JPG o WebP.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      this.logoError.set('La imagen pesa más de 2 MB. Sube una más liviana.');
      return;
    }
    this.isUploadingLogo.set(true);
    this.adminService.uploadLogo(this.clubId, file).subscribe({
      next: (res) => {
        this.isUploadingLogo.set(false);
        this.logoUrl = res.logo_url;
        this.logoBroken.set(false);
        this.clubUpdated.emit({ name: this.name.trim() || this.clubName, logo_url: res.logo_url });
        this.successMessage.set('Listo, ya cambiamos el logo del club.');
      },
      error: (err) => {
        this.isUploadingLogo.set(false);
        this.logoError.set(err.error?.detail || 'No pudimos subir el logo. Intenta de nuevo.');
      }
    });
  }

  removeLogo(): void {
    this.logoUrl = '';
    this.logoBroken.set(false);
    this.logoError.set('');
    this.successMessage.set('');
  }

  private map?: L.Map;
  private marker?: L.Marker;

  initialsOf(v: string): string {
    return initials(v);
  }

  cityOptions(): string[] {
    return CITIES.includes(this.city) || !this.city ? CITIES : [...CITIES, this.city];
  }

  ngOnInit(): void {
    if (this.clubName) this.name = this.clubName;
    if (this.initialAddress) this.address = this.initialAddress;
    if (this.initialPhone) this.phone = this.initialPhone;
    this.loadCurrentSettings();
  }

  ngAfterViewInit(): void {
    setTimeout(() => this.initMap(), 150);
  }

  ngOnDestroy(): void {
    this.map?.remove();
  }

  private loadCurrentSettings(): void {
    if (!this.clubId) return;
    this.adminService.getSettings(this.clubId).subscribe({
      next: (settings: ClubBookingSettings) => {
        if (settings.latitude != null) this.latitude = Number(settings.latitude);
        if (settings.longitude != null) this.longitude = Number(settings.longitude);
        if (settings.city) this.city = settings.city;
        if (settings.address) this.address = settings.address;
        if (settings.phone) this.phone = settings.phone;
        if (settings.name) this.name = settings.name;
        this.logoUrl = settings.logo_url || '';
        if (this.map && this.marker) {
          const latLng = L.latLng(this.latitude, this.longitude);
          this.marker.setLatLng(latLng);
          this.map.panTo(latLng);
        }
      },
      error: () => {
        // Se queda con los valores de Pereira.
      }
    });
  }

  /** Pin con el nombre del club, igual al del directorio. */
  private buildPin(): L.DivIcon {
    const wrap = document.createElement('div');
    const label = document.createElement('span');
    label.className = 'k-pin__label';
    label.textContent = this.clubName;
    const dot = document.createElement('span');
    dot.className = 'k-pin__dot';
    wrap.append(label, dot);
    return L.divIcon({ className: 'k-pin', html: wrap, iconSize: [0, 0], iconAnchor: [0, 0] });
  }

  private initMap(): void {
    if (!this.mapContainer?.nativeElement) return;
    const lat = this.latitude || 4.8085;
    const lng = this.longitude || -75.7142;

    this.map = L.map(this.mapContainer.nativeElement, { center: [lat, lng], zoom: 15, zoomControl: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19
    }).addTo(this.map);

    this.marker = L.marker([lat, lng], { draggable: true, icon: this.buildPin(), title: 'Ubicación del club' }).addTo(this.map);
    this.marker.on('dragend', () => {
      if (!this.marker) return;
      const p = this.marker.getLatLng();
      this.latitude = Number(p.lat.toFixed(6));
      this.longitude = Number(p.lng.toFixed(6));
    });
    this.map.on('click', (e: L.LeafletMouseEvent) => {
      this.latitude = Number(e.latlng.lat.toFixed(6));
      this.longitude = Number(e.latlng.lng.toFixed(6));
      this.marker?.setLatLng(e.latlng);
    });

    setTimeout(() => this.map?.invalidateSize(), 200);
  }

  onCoordinateChange(): void {
    if (this.map && this.marker && this.latitude && this.longitude) {
      const latLng = L.latLng(this.latitude, this.longitude);
      this.marker.setLatLng(latLng);
      this.map.panTo(latLng);
    }
  }

  detectCurrentLocation(): void {
    if (!navigator.geolocation) {
      this.errorMessage.set('Tu navegador no permite usar la ubicación del dispositivo.');
      return;
    }
    this.isDetecting.set(true);
    this.errorMessage.set('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.isDetecting.set(false);
        this.latitude = Number(pos.coords.latitude.toFixed(6));
        this.longitude = Number(pos.coords.longitude.toFixed(6));
        this.onCoordinateChange();
        this.successMessage.set('Tomamos tu ubicación actual. Si no es la entrada del club, mueve el pin y guarda.');
      },
      (err) => {
        this.isDetecting.set(false);
        this.errorMessage.set(`No pudimos obtener tu ubicación: ${err.message}`);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  }

  getDirectionsUrl(): string {
    return `https://www.google.com/maps/dir/?destination=${this.latitude},${this.longitude}`;
  }

  saveLocation(): void {
    if (!this.clubId) return;
    if (this.name.trim().length < 2) {
      this.errorMessage.set('Escribe el nombre del club (mínimo 2 letras).');
      return;
    }
    this.isSaving.set(true);
    this.successMessage.set('');
    this.errorMessage.set('');

    this.adminService
      .updateSettings(this.clubId, {
        latitude: this.latitude,
        longitude: this.longitude,
        city: this.city || 'Pereira',
        address: this.address,
        phone: this.phone,
        name: this.name.trim(),
        logo_url: this.logoUrl.trim()
      })
      .subscribe({
        next: (res) => {
          this.isSaving.set(false);
          this.clubUpdated.emit({ name: res.name || this.name.trim(), logo_url: res.logo_url ?? null });
          this.successMessage.set('Guardamos los datos del club y la ubicación.');
        },
        error: (err) => {
          this.isSaving.set(false);
          this.errorMessage.set(err.error?.detail || 'No pudimos guardar la ubicación. Intenta de nuevo.');
        }
      });
  }
}
