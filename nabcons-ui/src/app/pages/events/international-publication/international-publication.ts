
import {
  Component,
  OnInit,
  inject,
  ChangeDetectorRef
} from '@angular/core';

import { CommonModule } from '@angular/common';

import {
  InternationalPublication as PublicationRecord,
  InternationalPublicationService
} from '../../../core/services/international-publication';

import { environment } from '../../../../environments/environment';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { LanguageService } from '../../../core/i18n/language.service';
@Component({
  selector: 'app-international-publication',
  standalone: true,
  imports: [TranslatePipe, CommonModule],
  templateUrl: './international-publication.html',
  styleUrl: './international-publication.scss'
})
export class InternationalPublication implements OnInit {

  private publicationService =
    inject(InternationalPublicationService);

  private cdr = inject(ChangeDetectorRef);
  private readonly languageService = inject(LanguageService);

  publications: PublicationRecord[] = [];

  loading = true;
  errorMessage = '';

  private readonly fileBaseUrl =
    new URL(environment.apiUrl, window.location.origin).origin;

  ngOnInit(): void {
    this.loadPublications();
  }

  loadPublications(): void {
    this.loading = true;
    this.errorMessage = '';

    this.publicationService.getPublishedPublications()
      .subscribe({
        next: response => {
          this.publications = (response.data ?? [])
  .sort((a, b) => {
              const orderDifference =
                a.displayOrder - b.displayOrder;

              if (orderDifference !== 0) {
                return orderDifference;
              }

              const dateA = a.publicationDate
                ? new Date(a.publicationDate).getTime()
                : 0;

              const dateB = b.publicationDate
                ? new Date(b.publicationDate).getTime()
                : 0;

              return dateB - dateA;
            });

          this.loading = false;
          this.cdr.markForCheck();
        },
        error: error => {
          this.loading = false;
          this.errorMessage =
            error.error?.message ||
            'Unable to load international publications.';

          this.cdr.markForCheck();
        }
      });
  }

  getPdfUrl(url: string): string {
    if (!url) {
      return '';
    }

    return url.startsWith('http')
      ? url
      : `${this.fileBaseUrl}${url}`;
  }

  formatPublicationDate(date: string | null): string {
    if (!date) {
      return '';
    }

    const locale = this.languageService.language() === 'hi' ? 'hi-IN' : 'en-IN';

    return new Date(date).toLocaleDateString(locale, {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    });
  }
}
