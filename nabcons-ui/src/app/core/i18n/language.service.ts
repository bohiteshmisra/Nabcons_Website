import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';

export type Language = 'en' | 'hi';

const STORAGE_KEY = 'nabcons.language';

const TITLES: Record<Language, string> = {
  en: 'NABCONS | NABARD Consultancy Services',
  hi: 'नैबकॉन्स | नाबार्ड कंसल्टेंसी सर्विसेज'
};

/**
 * Current site language (English / Hindi).
 * The choice is remembered in the browser and applied to <html lang>.
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {

  private readonly document = inject(DOCUMENT);

  /**
   * Hindi dictionary (whitespace-normalised English keys). Loaded on demand
   * the first time Hindi is selected, so English visitors never download it.
   */
  private readonly hindi = signal<Map<string, string> | null>(null);
  private hindiLoading: Promise<void> | null = null;

  readonly language = signal<Language>(this.readStoredLanguage());
  readonly isHindi = computed(() => this.language() === 'hi');

  constructor() {
    this.apply(this.language());

    if (this.language() === 'hi') {
      void this.loadHindi();
    }
  }

  /** Resolves once the Hindi dictionary is available. */
  loadHindi(): Promise<void> {
    if (!this.hindiLoading) {
      this.hindiLoading = import('./hi').then(({ HI }) => {
        this.hindi.set(new Map(
          Object.entries(HI).map(([en, hi]) => [normalise(en), hi])
        ));
      });
    }

    return this.hindiLoading;
  }

  setLanguage(language: Language): void {
    if (language !== 'en' && language !== 'hi') {
      return;
    }

    this.language.set(language);
    this.apply(language);

    if (language === 'hi') {
      void this.loadHindi();
    }

    try {
      localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Storage can be unavailable (private mode); the choice still applies now.
    }
  }

  /**
   * Translates English UI text. Returns the English text unchanged when
   * English is selected or when no Hindi translation exists.
   */
  translate(text: string | null | undefined): string {
    if (text == null) {
      return '';
    }

    if (this.language() === 'en') {
      return text;
    }

    // Until the dictionary arrives (a moment), show English; reading the
    // signal re-renders the page as soon as it is loaded.
    const dictionary = this.hindi();
    return dictionary?.get(normalise(text)) ?? text;
  }

  /** True when a Hindi translation exists (used by tests). */
  hasTranslation(text: string): boolean {
    return this.hindi()?.has(normalise(text)) ?? false;
  }

  private apply(language: Language): void {
    const html = this.document.documentElement;
    html.lang = language;
    html.classList.toggle('lang-hi', language === 'hi');
    this.document.title = TITLES[language];
  }

  private readStoredLanguage(): Language {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  }
}

export function normalise(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}
