import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { environment } from '../../../environments/environment';

interface NamedCount {
  name: string | null;
  title?: string | null;
  views: number;
  visitors: number;
  avgSeconds: number;
}

export interface AnalyticsSummary {
  from: string;
  to: string;
  timeZone: string;
  totals: {
    pageViews: number;
    visitors: number;
    sessions: number;
    avgSecondsOnPage: number;
    bounceRate: number;
    pagesPerSession: number;
    contactEnquiries: number;
    partnerRequests: number;
  };
  daily: { date: string; views: number; visitors: number }[];
  hourly: { hour: number; views: number }[];
  topPages: NamedCount[];
  referrers: NamedCount[];
  devices: NamedCount[];
  browsers: NamedCount[];
  operatingSystems: NamedCount[];
  languages: NamedCount[];
}

interface Realtime {
  activeVisitors: number;
  pages: NamedCount[];
}

const TOKEN_KEY = 'nabcons.analytics.token';

/** Chart geometry (SVG user units). */
const LINE = { width: 760, height: 240, left: 44, right: 96, top: 16, bottom: 30 };
const BARS = { width: 760, height: 180, left: 44, right: 12, top: 12, bottom: 26 };

@Component({
  selector: 'app-analytics',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './analytics.html',
  styleUrl: './analytics.scss'
})
export class AnalyticsPage implements OnInit, OnDestroy {

  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl.replace(/\/$/, '');

  readonly Math = Math;
  readonly line = LINE;
  readonly bars = BARS;

  // ----- login -----
  username = '';
  password = '';
  readonly token = signal<string | null>(null);
  readonly loggingIn = signal(false);
  readonly loginError = signal('');

  // ----- data -----
  readonly range = signal<string>('30');
  customFrom = '';
  customTo = '';
  readonly loading = signal(false);
  readonly error = signal('');
  readonly summary = signal<AnalyticsSummary | null>(null);
  readonly realtime = signal<Realtime | null>(null);
  readonly showTable = signal(false);
  readonly hoverDay = signal<number | null>(null);
  readonly hoverHour = signal<number | null>(null);

  private realtimeTimer: ReturnType<typeof setInterval> | null = null;

  // =====================================================
  // Derived chart data
  // =====================================================

  readonly dailyMax = computed(() => {
    const s = this.summary();
    const max = s ? Math.max(0, ...s.daily.map(d => Math.max(d.views, d.visitors))) : 0;
    return niceMax(max);
  });

  readonly dailyTicks = computed(() => ticks(this.dailyMax()));

  readonly viewsPath = computed(() => this.linePath(d => d.views));
  readonly visitorsPath = computed(() => this.linePath(d => d.visitors));

  readonly xLabels = computed(() => {
    const days = this.summary()?.daily ?? [];
    if (!days.length) return [];
    const step = Math.max(1, Math.ceil(days.length / 7));
    return days
      .map((d, i) => ({ i, label: shortDate(d.date) }))
      .filter(x => x.i % step === 0 || x.i === days.length - 1)
      .filter((x, idx, arr) => idx === arr.length - 1 || arr[arr.length - 1].i - x.i >= step * 0.6)
      .map(x => ({ x: this.dayX(x.i), label: x.label }));
  });

  readonly lastPoint = computed(() => {
    const days = this.summary()?.daily ?? [];
    if (!days.length) return null;
    const i = days.length - 1;
    return {
      x: this.dayX(i),
      viewsY: this.y(days[i].views),
      visitorsY: this.y(days[i].visitors)
    };
  });

  readonly hourlyMax = computed(() => niceMax(Math.max(0, ...(this.summary()?.hourly ?? []).map(h => h.views))));
  readonly hourlyTicks = computed(() => ticks(this.hourlyMax()));

  readonly hourBars = computed(() => {
    const hours = this.summary()?.hourly ?? [];
    const plotW = BARS.width - BARS.left - BARS.right;
    const plotH = BARS.height - BARS.top - BARS.bottom;
    const slot = plotW / 24;
    const max = this.hourlyMax() || 1;
    return hours.map(h => {
      const height = (h.views / max) * plotH;
      return {
        hour: h.hour,
        views: h.views,
        x: BARS.left + h.hour * slot + 1,
        width: Math.max(1, slot - 2),
        y: BARS.top + plotH - height,
        height,
        slotX: BARS.left + h.hour * slot,
        slotW: slot
      };
    });
  });

  readonly hasData = computed(() => (this.summary()?.totals.pageViews ?? 0) > 0);

  // =====================================================
  // Lifecycle
  // =====================================================

  ngOnInit(): void {
    try {
      const saved = JSON.parse(sessionStorage.getItem(TOKEN_KEY) || 'null') as { token: string; expiresAt: string } | null;
      if (saved && new Date(saved.expiresAt).getTime() > Date.now() + 60_000) {
        this.token.set(saved.token);
        this.load();
      }
    } catch {
      // ignore
    }
  }

  ngOnDestroy(): void {
    this.stopRealtime();
  }

  // =====================================================
  // Login
  // =====================================================

  login(): void {
    this.loginError.set('');
    if (!this.username.trim() || !this.password) {
      this.loginError.set('Please enter your user id and password.');
      return;
    }

    this.loggingIn.set(true);
    this.http.post<{ token: string; expiresAt: string }>(`${this.api}/analytics/login`, {
      username: this.username.trim(),
      password: this.password
    }).subscribe({
      next: (res) => {
        this.password = '';
        this.loggingIn.set(false);
        this.token.set(res.token);
        try {
          sessionStorage.setItem(TOKEN_KEY, JSON.stringify(res));
        } catch {
          // ignore
        }
        this.load();
      },
      error: (err: HttpErrorResponse) => {
        this.loggingIn.set(false);
        this.loginError.set(
          err.status === 401 ? 'Invalid user id or password.' :
          err.status === 429 ? 'Too many attempts. Please wait a minute and try again.' :
          err.error?.message || 'Unable to sign in right now. Please try again later.');
      }
    });
  }

  logout(message = ''): void {
    this.stopRealtime();
    this.token.set(null);
    this.summary.set(null);
    this.realtime.set(null);
    this.loginError.set(message);
    try {
      sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore
    }
  }

  // =====================================================
  // Data
  // =====================================================

  setRange(range: string): void {
    this.range.set(range);
    if (range !== 'custom') {
      this.load();
    }
  }

  applyCustomRange(): void {
    if (!this.customFrom || !this.customTo || this.customFrom > this.customTo) {
      this.error.set('Please choose a valid start and end date.');
      return;
    }
    this.range.set('custom');
    this.load();
  }

  load(): void {
    const token = this.token();
    if (!token) return;

    const query = this.range() === 'custom'
      ? `from=${this.customFrom}&to=${this.customTo}`
      : `days=${this.range()}`;

    this.loading.set(true);
    this.error.set('');
    this.hoverDay.set(null);

    this.http.get<AnalyticsSummary>(`${this.api}/analytics/summary?${query}`, { headers: this.auth(token) }).subscribe({
      next: (summary) => {
        this.summary.set(summary);
        this.loading.set(false);
        this.startRealtime();
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        if (err.status === 401) {
          this.logout('Your session has expired. Please sign in again.');
          return;
        }
        this.error.set(err.error?.message || 'Unable to load analytics. Please try again.');
      }
    });
  }

  private loadRealtime(): void {
    const token = this.token();
    if (!token) return;
    this.http.get<Realtime>(`${this.api}/analytics/realtime`, { headers: this.auth(token) }).subscribe({
      next: (r) => this.realtime.set(r),
      error: (err: HttpErrorResponse) => {
        if (err.status === 401) this.logout('Your session has expired. Please sign in again.');
      }
    });
  }

  private startRealtime(): void {
    this.loadRealtime();
    if (!this.realtimeTimer) {
      this.realtimeTimer = setInterval(() => this.loadRealtime(), 30_000);
    }
  }

  private stopRealtime(): void {
    if (this.realtimeTimer) {
      clearInterval(this.realtimeTimer);
      this.realtimeTimer = null;
    }
  }

  private auth(token: string): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  // =====================================================
  // Chart helpers (used by the template)
  // =====================================================

  dayX(i: number): number {
    const n = this.summary()?.daily.length ?? 1;
    const plotW = LINE.width - LINE.left - LINE.right;
    return n <= 1 ? LINE.left + plotW / 2 : LINE.left + (i / (n - 1)) * plotW;
  }

  y(value: number): number {
    const plotH = LINE.height - LINE.top - LINE.bottom;
    const max = this.dailyMax() || 1;
    return LINE.top + plotH - (value / max) * plotH;
  }

  hourY(value: number): number {
    const plotH = BARS.height - BARS.top - BARS.bottom;
    return BARS.top + plotH - (value / (this.hourlyMax() || 1)) * plotH;
  }

  /** Hover slot for day i (wider than the point, easy to hit). */
  daySlot(i: number): { x: number; width: number } {
    const n = this.summary()?.daily.length ?? 1;
    const plotW = LINE.width - LINE.left - LINE.right;
    const w = n <= 1 ? plotW : plotW / (n - 1);
    return { x: this.dayX(i) - w / 2, width: w };
  }

  /** Tooltip position as a % of the chart width. */
  tooltipLeft(x: number, width: number): number {
    return Math.min(85, Math.max(15, (x / width) * 100));
  }

  barWidth(value: number, list: NamedCount[]): number {
    const max = Math.max(1, ...list.map(r => r.views));
    return Math.max(2, (value / max) * 100);
  }

  share(value: number, list: NamedCount[]): number {
    const total = list.reduce((sum, r) => sum + r.views, 0) || 1;
    return Math.round((value / total) * 100);
  }

  languageName(code: string | null): string {
    return code === 'hi' ? 'Hindi (हिन्दी)' : code === 'en' ? 'English' : code || 'Unknown';
  }

  duration(seconds: number): string {
    if (!seconds) return '0s';
    const m = Math.floor(seconds / 60);
    const s = Math.round(seconds % 60);
    return m ? `${m}m ${s.toString().padStart(2, '0')}s` : `${s}s`;
  }

  number(value: number): string {
    return (value ?? 0).toLocaleString('en-IN');
  }

  fullDate(date: string): string {
    return new Date(date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  }

  hourLabel(hour: number): string {
    const h = hour % 12 || 12;
    return `${h} ${hour < 12 ? 'AM' : 'PM'}`;
  }

  rangeLabel(): string {
    const s = this.summary();
    if (!s || !s.daily.length) return '';
    return `${shortDate(s.daily[0].date)} – ${shortDate(s.daily[s.daily.length - 1].date)} (IST)`;
  }

  private linePath(pick: (d: { views: number; visitors: number }) => number): string {
    const days = this.summary()?.daily ?? [];
    return days.map((d, i) => `${i ? 'L' : 'M'}${this.dayX(i).toFixed(1)},${this.y(pick(d)).toFixed(1)}`).join(' ');
  }
}

/** Rounds the axis maximum up so the 4 grid steps are whole, round numbers. */
function niceMax(value: number): number {
  if (value <= 4) return 4;
  const raw = value / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(raw)));
  // Fractional multipliers only where the result is still a whole number.
  const multipliers = magnitude >= 10 ? [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10] : [1, 2, 3, 4, 5, 6, 8, 10];
  const step = multipliers.map(m => m * magnitude).find(s => s >= raw) ?? 10 * magnitude;
  return step * 4;
}

function ticks(max: number): number[] {
  return [0, 1, 2, 3, 4].map(i => Math.round((max / 4) * i));
}

function shortDate(date: string): string {
  return new Date(date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
