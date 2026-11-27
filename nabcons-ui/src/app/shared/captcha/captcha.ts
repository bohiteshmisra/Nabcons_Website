import { Component, Input, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ControlContainer, FormsModule, NgForm } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { environment } from '../../../environments/environment';

import { TranslatePipe } from '../../core/i18n/translate.pipe';
interface CaptchaResponse {
  captchaId: string;
  image: string;
  expiresInSeconds: number;
}

/**
 * Security-code (captcha) field for public forms.
 * Place it inside a template-driven <form>; its input joins that form's
 * validation. Read `captchaId()` and `answer()` when submitting and call
 * `refresh()` after every submission (codes are single-use).
 */
@Component({
  selector: 'app-captcha',
  standalone: true,
  imports: [TranslatePipe, CommonModule, FormsModule],
  viewProviders: [{ provide: ControlContainer, useExisting: NgForm }],
  templateUrl: './captcha.html',
  styleUrl: './captcha.scss'
})
export class CaptchaComponent implements OnInit, OnDestroy {

  private readonly http = inject(HttpClient);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly endpoint = `${environment.apiUrl.replace(/\/$/, '')}/public/captcha`;

  /** Unique id for the input (two captchas can be on one page). */
  @Input() inputId = 'captchaAnswer';

  // Signals, so the view always updates when a new code arrives.
  readonly captchaId = signal('');
  readonly image = signal<SafeUrl | null>(null);
  readonly answer = signal('');
  readonly loading = signal(false);
  readonly loadError = signal(false);

  private expiryTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.refresh();
  }

  ngOnDestroy(): void {
    this.clearTimer();
  }

  refresh(): void {
    this.clearTimer();
    this.loading.set(true);
    this.loadError.set(false);
    this.answer.set('');

    this.http.get<CaptchaResponse>(this.endpoint).subscribe({
      next: (response) => {
        this.captchaId.set(response.captchaId);
        // Our own API's SVG data URL, shown in an <img> (scripts cannot run).
        this.image.set(this.sanitizer.bypassSecurityTrustUrl(response.image));
        this.loading.set(false);

        // Fetch a fresh code shortly before this one expires.
        const seconds = Math.max(30, (response.expiresInSeconds || 300) - 15);
        this.expiryTimer = setTimeout(() => this.refresh(), seconds * 1000);
      },
      error: () => {
        this.captchaId.set('');
        this.image.set(null);
        this.loading.set(false);
        this.loadError.set(true);
      }
    });
  }

  onAnswerInput(value: string): void {
    this.answer.set((value || '').toUpperCase().replace(/[^A-Z0-9]/g, ''));
  }

  private clearTimer(): void {
    if (this.expiryTimer) {
      clearTimeout(this.expiryTimer);
      this.expiryTimer = null;
    }
  }
}
