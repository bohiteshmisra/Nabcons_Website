import { Pipe, PipeTransform, inject } from '@angular/core';
import { LanguageService } from './language.service';

/**
 * Translates English UI text to the selected language.
 *
 *   {{ 'Contact Us' | t }}
 *   [placeholder]="'Enter Name' | t"
 *
 * Impure so it re-evaluates when the language changes; reading the
 * language signal also schedules the view for refresh.
 */
@Pipe({ name: 't', standalone: true, pure: false })
export class TranslatePipe implements PipeTransform {

  private readonly languageService = inject(LanguageService);

  transform(text: string | null | undefined): string {
    return this.languageService.translate(text);
  }
}
