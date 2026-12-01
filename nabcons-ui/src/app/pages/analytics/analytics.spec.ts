import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AnalyticsPage, AnalyticsSummary } from './analytics';

function sampleSummary(): AnalyticsSummary {
  const named = (name: string | null, views: number) => ({ name, views, visitors: Math.round(views / 2), avgSeconds: 30 });
  return {
    from: '', to: '', timeZone: 'Asia/Kolkata',
    totals: { pageViews: 120, visitors: 45, sessions: 60, avgSecondsOnPage: 75, bounceRate: 40, pagesPerSession: 2, contactEnquiries: 3, partnerRequests: 1 },
    daily: [
      { date: '2026-11-29', views: 30, visitors: 10 },
      { date: '2026-11-30', views: 50, visitors: 20 },
      { date: '2026-12-01', views: 40, visitors: 15 }
    ],
    hourly: Array.from({ length: 24 }, (_, hour) => ({ hour, views: hour === 11 ? 20 : 2 })),
    topPages: [{ ...named('/', 70), title: 'Home' }, { ...named('/about/overview', 50), title: 'About Us' }],
    referrers: [named(null, 80), named('google.com', 40)],
    devices: [named('Desktop', 90), named('Mobile', 30)],
    browsers: [named('Chrome', 120)],
    operatingSystems: [named('Windows', 120)],
    languages: [named('en', 100), named('hi', 20)]
  };
}

describe('AnalyticsPage', () => {
  let fixture: ComponentFixture<AnalyticsPage>;
  let page: AnalyticsPage;
  let http: HttpTestingController;
  let el: HTMLElement;

  beforeEach(async () => {
    sessionStorage.removeItem('nabcons.analytics.token');
    await TestBed.configureTestingModule({
      imports: [AnalyticsPage],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    fixture = TestBed.createComponent(AnalyticsPage);
    page = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    page.ngOnDestroy();
    http.match(() => true).forEach(r => r.flush({}));
    sessionStorage.removeItem('nabcons.analytics.token');
  });

  function signIn(): void {
    page.username = 'website_stats';
    page.password = 'secret-password';
    page.login();
    http.expectOne(r => r.url.endsWith('/analytics/login'))
      .flush({ token: 'tok-123', expiresAt: '2099-01-01T00:00:00Z' });
    const summary = http.expectOne(r => r.url.includes('/analytics/summary'));
    expect(summary.request.headers.get('Authorization')).toBe('Bearer tok-123');
    expect(summary.request.url).toContain('days=30');
    summary.flush(sampleSummary());
    http.expectOne(r => r.url.endsWith('/analytics/realtime')).flush({ activeVisitors: 2, pages: [] });
    fixture.detectChanges();
  }

  it('asks for the user id and password first', () => {
    expect(el.querySelector('#an-user')).toBeTruthy();
    expect(el.querySelector('#an-pass')).toBeTruthy();
    expect(el.querySelector('.kpis')).toBeNull();
  });

  it('shows an error for a wrong password', () => {
    page.username = 'website_stats';
    page.password = 'wrong';
    page.login();
    http.expectOne(r => r.url.endsWith('/analytics/login'))
      .flush({ message: 'Invalid' }, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();
    expect(el.querySelector('.alert.error')?.textContent).toContain('Invalid user id or password');
    expect(page.token()).toBeNull();
  });

  it('signs in, clears the password and shows the statistics', () => {
    signIn();
    expect(page.password).toBe('');
    const kpis = Array.from(el.querySelectorAll('.kpi-value')).map(k => k.textContent?.trim());
    expect(kpis[0]).toBe('120');
    expect(kpis[1]).toBe('45');
    expect(el.querySelector('.live')?.textContent).toContain('2 active now');
    expect(el.querySelectorAll('.rank-table tbody tr').length).toBe(2);
    expect(el.textContent).toContain('Direct / bookmark');
    expect(el.textContent).toContain('Hindi (हिन्दी)');
    expect(el.querySelectorAll('path.series-line').length).toBe(2);
  });

  it('shows a tooltip for the hovered day and a table view', () => {
    signIn();
    page.hoverDay.set(1);
    fixture.detectChanges();
    expect(el.querySelector('.tooltip')?.textContent).toContain('50');

    page.showTable.set(true);
    fixture.detectChanges();
    expect(el.querySelectorAll('.data-table tbody tr').length).toBe(3);
  });

  it('changes the date range', () => {
    signIn();
    page.setRange('7');
    http.expectOne(r => r.url.includes('days=7')).flush(sampleSummary());
  });

  it('returns to the login when the session expires', () => {
    signIn();
    page.load();
    http.expectOne(r => r.url.includes('/analytics/summary'))
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();
    expect(page.token()).toBeNull();
    expect(el.querySelector('.alert.error')?.textContent).toContain('session has expired');
  });

  it('formats durations and picks whole-number axis steps', () => {
    expect(page.duration(75)).toBe('1m 15s');
    expect(page.duration(9)).toBe('9s');
    expect(page.dailyTicks()).toEqual([0, 1, 2, 3, 4]);
    signIn();
    expect(page.dailyMax()).toBe(60);
    expect(page.dailyTicks()).toEqual([0, 15, 30, 45, 60]);
  });
});
