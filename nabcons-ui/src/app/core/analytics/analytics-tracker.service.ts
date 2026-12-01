import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LanguageService } from '../i18n/language.service';

const VISITOR_KEY = 'nabcons.analytics.visitor';
const SESSION_KEY = 'nabcons.analytics.session';
const SESSION_TIMEOUT_MS = 30 * 60 * 1000;

/**
 * NABCONS' own website analytics (no third-party service).
 *
 * Sends one "pageview" per page visited and an "engagement" event with the
 * seconds spent on it when the visitor leaves. No cookies and no personal
 * data: the visitor id is a random value kept in the browser.
 * The CMS (/admin) and the analytics page are never tracked.
 */
@Injectable({ providedIn: 'root' })
export class AnalyticsTrackerService {

  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly language = inject(LanguageService);
  private readonly endpoint = `${environment.apiUrl.replace(/\/$/, '')}/public/analytics/collect`;

  private started = false;
  private current: { id: string; startedAt: number; visibleMs: number; visibleSince: number | null } | null = null;

  start(): void {
    if (this.started || typeof window === 'undefined' || typeof fetch !== 'function') {
      return;
    }
    this.started = true;

    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe(e => this.onPage(e.urlAfterRedirects));

    // Report time on page when the tab is hidden or closed.
    this.document.addEventListener('visibilitychange', () => {
      if (this.document.visibilityState === 'hidden') {
        this.pauseTimer();
        this.sendEngagement();
      } else {
        this.resumeTimer();
      }
    });
    window.addEventListener('pagehide', () => {
      this.pauseTimer();
      this.sendEngagement();
    });
  }

  private onPage(url: string): void {
    // Finish the previous page first.
    this.pauseTimer();
    this.sendEngagement();
    this.current = null;

    const path = url.split(/[?#]/)[0] || '/';
    if (/^\/(admin|analytics)(\/|$)/i.test(path)) {
      return;
    }

    const session = this.touchSession();
    const id = randomId();

    this.current = { id, startedAt: Date.now(), visibleMs: 0, visibleSince: Date.now() };

    this.send({
      type: 'pageview',
      pageviewId: id,
      path,
      title: this.document.title?.slice(0, 200),
      // The referring website matters only for the first page of a visit.
      referrer: session.isNew ? this.document.referrer.slice(0, 500) : '',
      visitorId: this.visitorId(),
      sessionId: session.id,
      language: this.language.language(),
      screenWidth: Math.round(window.innerWidth || 0)
    });
  }

  private sendEngagement(): void {
    if (!this.current) {
      return;
    }

    const seconds = Math.round(this.current.visibleMs / 1000);
    if (seconds > 0) {
      this.send({ type: 'engagement', pageviewId: this.current.id, seconds });
    }
  }

  private pauseTimer(): void {
    if (this.current?.visibleSince != null) {
      this.current.visibleMs += Date.now() - this.current.visibleSince;
      this.current.visibleSince = null;
    }
  }

  private resumeTimer(): void {
    if (this.current && this.current.visibleSince == null) {
      this.current.visibleSince = Date.now();
    }
  }

  private send(body: Record<string, unknown>): void {
    try {
      void fetch(this.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        keepalive: true,
        credentials: 'omit'
      }).catch(() => undefined);
    } catch {
      // Analytics must never affect the website.
    }
  }

  private visitorId(): string {
    try {
      let id = localStorage.getItem(VISITOR_KEY);
      if (!id) {
        id = randomId();
        localStorage.setItem(VISITOR_KEY, id);
      }
      return id;
    } catch {
      return randomId();
    }
  }

  /** A visit ends after 30 minutes without activity. */
  private touchSession(): { id: string; isNew: boolean } {
    const now = Date.now();
    try {
      const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null') as { id: string; last: number } | null;
      const isNew = !saved || now - saved.last > SESSION_TIMEOUT_MS;
      const id = isNew ? randomId() : saved!.id;
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id, last: now }));
      return { id, isNew };
    } catch {
      return { id: randomId(), isNew: true };
    }
  }
}

function randomId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'x' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}
