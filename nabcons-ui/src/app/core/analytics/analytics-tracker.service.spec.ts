import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { AnalyticsTrackerService } from './analytics-tracker.service';

@Component({ standalone: true, template: '' })
class Blank {}

describe('AnalyticsTrackerService', () => {
  let calls: { url: string; body: Record<string, unknown> }[];
  let originalFetch: typeof fetch;

  beforeEach(() => {
    calls = [];
    originalFetch = globalThis.fetch;
    globalThis.fetch = ((url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(init.body as string) });
      return Promise.resolve(new Response(null, { status: 204 }));
    }) as typeof fetch;
    sessionStorage.removeItem('nabcons.analytics.session');

    TestBed.configureTestingModule({
      providers: [provideRouter([
        { path: '', component: Blank },
        { path: 'about/overview', component: Blank },
        { path: 'admin/login', component: Blank },
        { path: 'analytics', component: Blank }
      ])]
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('sends a page view per public page with the same visitor and visit ids', async () => {
    TestBed.inject(AnalyticsTrackerService).start();
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/');
    await router.navigateByUrl('/about/overview?x=1');

    const views = calls.filter(c => c.body['type'] === 'pageview');
    expect(views.map(v => v.body['path'])).toEqual(['/', '/about/overview']);
    expect(views[0].url).toContain('/public/analytics/collect');
    expect(views[0].body['visitorId']).toBe(views[1].body['visitorId']);
    expect(views[0].body['sessionId']).toBe(views[1].body['sessionId']);
    expect(views[0].body['language']).toBe('en');
  });

  it('never tracks the CMS or the analytics page', async () => {
    TestBed.inject(AnalyticsTrackerService).start();
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/admin/login');
    await router.navigateByUrl('/analytics');

    expect(calls.filter(c => c.body['type'] === 'pageview')).toEqual([]);
  });
});
