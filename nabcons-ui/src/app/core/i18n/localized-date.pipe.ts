import { Pipe, PipeTransform, inject } from '@angular/core';
import { formatDate, registerLocaleData } from '@angular/common';
import localeHi from '@angular/common/locales/hi';
import { LanguageService } from './language.service';

registerLocaleData(localeHi, 'hi');

/**
 * Like Angular's date pipe, but uses Hindi month names when Hindi is selected.
 *
 *   {{ item.releaseDate | ldate:'dd MMM yyyy' }}
 */
@Pipe({ name: 'ldate', standalone: true, pure: false })
export class LocalizedDatePipe implements PipeTransform {

  private readonly languageService = inject(LanguageService);

  transform(value: string | number | Date | null | undefined, format = 'mediumDate'): string {
    if (value === null || value === undefined || value === '') {
      return '';
    }

    const locale = this.languageService.language() === 'hi' ? 'hi' : 'en-US';

    try {
      return formatDate(value, format, locale);
    } catch {
      return '';
    }
  }
}
