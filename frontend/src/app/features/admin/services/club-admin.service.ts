import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface PricingRuleSlot {
  id?: string;
  start_time: string;
  end_time: string;
  price_cents: number;
  weekday_mask?: number;
}

export interface AdminCourt {
  id: string;
  name: string;
  sport: string;
  surface: string;
  player_format: string;
  is_covered: boolean;
  has_lighting: boolean;
  is_active: boolean;
  position: number;
  shape?: any;
  price_per_hour_cents?: number;
  pricing_rules?: PricingRuleSlot[];
}

export interface AdminCourtCreate {
  name: string;
  sport: string;
  surface: string;
  player_format: string;
  is_covered: boolean;
  has_lighting: boolean;
  position?: number;
  price_per_hour_cents?: number;
  pricing_rules?: PricingRuleSlot[];
}

export interface AdminBooking {
  id: string;
  code: string;
  club_id: string;
  court_id: string;
  court_name: string;
  period_start: string; // ISO
  period_end: string;
  status: 'held' | 'confirmed' | 'completed' | 'cancelled' | 'no_show' | 'expired';
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  price_cents: number;
  currency: string;
  payment_status: string;
  origin?: 'public' | 'admin' | 'staff' | string;
  created_by_name?: string;
  cancellation_reason?: string;
  created_at?: string;
}

export interface AdminUpdateBooking {
  status?: 'held' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';
  payment_status?: string;
  cancellation_reason?: string;
  customer_name?: string;
  customer_phone?: string;
  customer_email?: string;
  price_cents?: number;
}

export interface AdminCreateBooking {
  court_id: string;
  period_start: string; // ISO
  duration_minutes: number;
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  price_cents?: number;
  payment_status?: string;
  notes?: string;
}

export interface AdminBlock {
  id: string;
  club_id: string;
  court_id: string | null;
  period_start: string; // ISO UTC
  period_end: string;
  kind: 'maintenance' | 'tournament' | 'event' | 'closure' | 'weather' | 'other' | string;
  reason?: string | null;
  created_at: string;
}

export interface AdminCreateBlock {
  court_id?: string | null;
  period_start: string; // ISO UTC
  period_end: string;   // ISO UTC
  kind: string;
  reason?: string;
}

export interface ClubStaffMember {
  id: string;
  user_id: string;
  club_id: string;
  role: 'admin' | 'staff' | 'owner';
  is_active: boolean;
  user_email: string;
  user_full_name: string;
  user_phone?: string | null;
  created_at: string;
}

export interface ClubStaffCreate {
  email: string;
  full_name: string;
  role: 'staff' | 'admin';
  password?: string;
  phone?: string;
}

export interface BusinessHourItem {
  weekday: number; // 0=Lunes ... 6=Domingo
  opens_at: string; // "06:00"
  closes_at: string; // "23:00"
  closes_next_day?: boolean;
}

export interface BusinessHoursAdminResponse {
  id: string;
  weekday: number;
  opens_at: string;
  closes_at: string;
  closes_next_day: boolean;
}

export interface CourtLayoutItem {
  court_id: string;
  shape: {
    kind: 'rect' | 'polygon';
    x: number;
    y: number;
    w: number;
    h: number;
    rotation?: number;
  };
}

export interface DecorationItem {
  label: string;
  icon?: string;
  shape: {
    kind: 'rect' | 'polygon';
    x: number;
    y: number;
    w: number;
    h: number;
    rotation?: number;
  };
}

export interface ClubLayout {
  id?: string;
  club_id?: string;
  name: string;
  view_box_w: number;
  view_box_h: number;
  courts: CourtLayoutItem[];
  decorations: DecorationItem[];
}

export interface ClubDashboardInfo {
  club_id: string;
  club_name: string;
  logo_url?: string | null;
  slug: string;
  is_published: boolean;
  phone?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  city?: string | null;
  role: string;
  timezone: string;
}

@Injectable({
  providedIn: 'root'
})
export class ClubAdminService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/clubs';

  // --- Club Info & Portal ---
  getClubInfo(clubId: string): Observable<ClubDashboardInfo> {
    return this.http.get<ClubDashboardInfo>(`${this.baseUrl}/${clubId}/dashboard`);
  }

  // --- Courts ---
  getCourts(clubId: string): Observable<AdminCourt[]> {
    return this.http.get<AdminCourt[]>(`${this.baseUrl}/${clubId}/courts`);
  }

  createCourt(clubId: string, req: AdminCourtCreate): Observable<AdminCourt> {
    return this.http.post<AdminCourt>(`${this.baseUrl}/${clubId}/courts`, req);
  }

  updateCourt(clubId: string, courtId: string, patch: Partial<AdminCourt>): Observable<AdminCourt> {
    return this.http.patch<AdminCourt>(`${this.baseUrl}/${clubId}/courts/${courtId}`, patch);
  }

  deleteCourt(clubId: string, courtId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${clubId}/courts/${courtId}`);
  }

  // --- Bookings & Timeline ---
  getBookings(clubId: string, startDate: string, endDate: string): Observable<AdminBooking[]> {
    const params = new HttpParams().set('start_date', startDate).set('end_date', endDate);
    return this.http.get<AdminBooking[]>(`${this.baseUrl}/${clubId}/bookings`, { params });
  }

  createBooking(clubId: string, req: AdminCreateBooking): Observable<AdminBooking> {
    return this.http.post<AdminBooking>(`${this.baseUrl}/${clubId}/bookings`, req);
  }

  updateBookingStatus(
    clubId: string,
    bookingId: string,
    status: 'cancelled' | 'no_show' | 'completed' | 'confirmed',
    cancellation_reason?: string,
    payment_status?: string
  ): Observable<AdminBooking> {
    const body: Record<string, any> = { status };
    if (cancellation_reason) body['cancellation_reason'] = cancellation_reason;
    if (payment_status) {
      body['payment_status'] = payment_status;
    } else if (status === 'completed') {
      body['payment_status'] = 'paid';
    }
    return this.http.patch<AdminBooking>(`${this.baseUrl}/${clubId}/bookings/${bookingId}`, body);
  }

  updateBooking(
    clubId: string,
    bookingId: string,
    data: AdminUpdateBooking
  ): Observable<AdminBooking> {
    return this.http.patch<AdminBooking>(`${this.baseUrl}/${clubId}/bookings/${bookingId}`, data);
  }

  deleteBooking(clubId: string, bookingId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${clubId}/bookings/${bookingId}`);
  }

  // --- Layout & Map ---
  getLayout(clubId: string): Observable<ClubLayout> {
    return this.http.get<ClubLayout>(`${this.baseUrl}/${clubId}/layout`);
  }

  updateLayout(clubId: string, layout: ClubLayout): Observable<ClubLayout> {
    return this.http.put<ClubLayout>(`${this.baseUrl}/${clubId}/layout`, layout);
  }

  // --- Staff & Recepcionistas ---
  getStaff(clubId: string): Observable<ClubStaffMember[]> {
    return this.http.get<ClubStaffMember[]>(`${this.baseUrl}/${clubId}/staff`);
  }

  createStaff(clubId: string, req: ClubStaffCreate): Observable<ClubStaffMember> {
    return this.http.post<ClubStaffMember>(`${this.baseUrl}/${clubId}/staff`, req);
  }

  deleteStaff(clubId: string, memberId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${clubId}/staff/${memberId}`);
  }

  // --- Blocks / Horarios Bloqueados (Mantenimiento, Torneos, etc.) ---
  getBlocks(clubId: string, courtId?: string): Observable<AdminBlock[]> {
    let params = new HttpParams();
    if (courtId) {
      params = params.set('court_id', courtId);
    }
    return this.http.get<AdminBlock[]>(`${this.baseUrl}/${clubId}/blocks`, { params });
  }

  createBlock(clubId: string, req: AdminCreateBlock): Observable<AdminBlock> {
    return this.http.post<AdminBlock>(`${this.baseUrl}/${clubId}/blocks`, req);
  }

  deleteBlock(clubId: string, blockId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${clubId}/blocks/${blockId}`);
  }

  // --- Business Hours / Horarios de Atención ---
  getBusinessHours(clubId: string): Observable<BusinessHoursAdminResponse[]> {
    return this.http.get<BusinessHoursAdminResponse[]>(`${this.baseUrl}/${clubId}/business-hours`);
  }

  updateBusinessHours(clubId: string, hours: BusinessHourItem[]): Observable<BusinessHoursAdminResponse[]> {
    return this.http.put<BusinessHoursAdminResponse[]>(`${this.baseUrl}/${clubId}/business-hours`, { hours });
  }

  // --- Booking Durations & Settings ---
  getSettings(clubId: string): Observable<ClubBookingSettings> {
    return this.http.get<ClubBookingSettings>(`${this.baseUrl}/${clubId}/settings`);
  }

  updateSettings(clubId: string, settings: Partial<ClubBookingSettings>): Observable<ClubBookingSettings> {
    return this.http.patch<ClubBookingSettings>(`${this.baseUrl}/${clubId}/settings`, settings);
  }

  /** Sube el logo del club (PNG, JPG o WebP, máximo 2 MB); el servidor lo guarda y lo deja como logo actual. */
  uploadLogo(clubId: string, file: File): Observable<{ logo_url: string }> {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<{ logo_url: string }>(`${this.baseUrl}/${clubId}/logo`, body);
  }

  // --- Reports & KPIs ---
  getOccupancyReport(clubId: string, startDate: string, endDate: string): Observable<ClubOccupancyReport> {
    const params = new HttpParams().set('start_date', startDate).set('end_date', endDate);
    return this.http.get<ClubOccupancyReport>(`${this.baseUrl}/${clubId}/reports/occupancy`, {
      params,
      withCredentials: true
    });
  }

  getRevenueReport(clubId: string, startDate: string, endDate: string): Observable<ClubRevenueReport> {
    const params = new HttpParams().set('start_date', startDate).set('end_date', endDate);
    return this.http.get<ClubRevenueReport>(`${this.baseUrl}/${clubId}/reports/revenue`, {
      params,
      withCredentials: true
    });
  }

  // --- Real-time SSE ---
  connectSse(clubId: string): EventSource {
    return new EventSource(`${this.baseUrl}/${clubId}/events`);
  }

  // --- Daily Store Sales ---
  getStoreSales(clubId: string): Observable<DailyStoreSale[]> {
    return this.http.get<DailyStoreSale[]>(`${this.baseUrl}/${clubId}/store-sales`, {
      withCredentials: true
    });
  }

  saveStoreSale(
    clubId: string,
    data: { sale_date: string; amount_cents: number; notes?: string }
  ): Observable<DailyStoreSale> {
    return this.http.post<DailyStoreSale>(`${this.baseUrl}/${clubId}/store-sales`, data, {
      withCredentials: true
    });
  }

  deleteStoreSale(clubId: string, saleId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${clubId}/store-sales/${saleId}`, {
      withCredentials: true
    });
  }
}

export interface DailyStoreSale {
  id: string;
  club_id: string;
  sale_date: string;
  amount_cents: number;
  notes?: string | null;
  created_at: string;
}

export interface OccupancySlotReport {
  time_bucket: string;
  available_minutes: number;
  booked_minutes: number;
  occupancy_percentage: number;
}

export interface OccupancyCourtReport {
  court_id: string;
  court_name: string;
  available_minutes: number;
  booked_minutes: number;
  occupancy_percentage: number;
}

export interface ClubOccupancyReport {
  club_id: string;
  start_date: string;
  end_date: string;
  total_available_minutes: number;
  total_booked_minutes: number;
  overall_occupancy_percentage: number;
  by_time_of_day: OccupancySlotReport[];
  by_court: OccupancyCourtReport[];
}

export interface RevenueDailyReport {
  date: string;
  booking_count: number;
  paid_booking_count?: number;
  pending_booking_count?: number;
  total_revenue_cents: number;
  paid_revenue_cents?: number;
  pending_revenue_cents?: number;
  average_ticket_cents: number;
}

export interface RevenueCourtReport {
  court_id: string;
  court_name: string;
  booking_count: number;
  paid_booking_count?: number;
  pending_booking_count?: number;
  total_revenue_cents: number;
  paid_revenue_cents?: number;
  pending_revenue_cents?: number;
}

export interface ClubRevenueReport {
  club_id: string;
  start_date: string;
  end_date: string;
  currency: string;
  total_revenue_cents: number;
  paid_revenue_cents?: number;
  pending_revenue_cents?: number;
  paid_bookings_count?: number;
  pending_bookings_count?: number;
  total_bookings: number;
  average_ticket_cents: number;
  daily: RevenueDailyReport[];
  by_court: RevenueCourtReport[];
}

export interface ClubAnnouncement {
  is_active: boolean;
  title: string;
  description: string;
  tag?: string;
  image_url?: string | null;
  action_type: 'whatsapp' | 'link' | 'none';
  action_label?: string;
  action_phone?: string | null;
  action_url?: string | null;
}

export interface ClubBookingSettings {
  allowed_durations: number[];
  default_duration: number;
  slot_step_minutes?: number | null;
  court_selection_mode?: 'manual' | 'by_category';
  currency?: string;
  latitude?: number | null;
  longitude?: number | null;
  city?: string | null;
  address?: string | null;
  phone?: string | null;
  name?: string | null;
  logo_url?: string | null;
  announcement?: ClubAnnouncement | null;
}

