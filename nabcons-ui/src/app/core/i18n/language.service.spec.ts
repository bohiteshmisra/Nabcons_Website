import { TestBed } from '@angular/core/testing';
import { LanguageService } from './language.service';
import { HI } from './hi';

describe('LanguageService', () => {
  beforeEach(() => {
    localStorage.removeItem('nabcons.language');
    TestBed.resetTestingModule();
  });

  afterEach(() => localStorage.removeItem('nabcons.language'));

  it('starts in English and returns text unchanged', () => {
    const service = TestBed.inject(LanguageService);
    expect(service.language()).toBe('en');
    expect(service.translate('Contact Us')).toBe('Contact Us');
    expect(document.documentElement.lang).toBe('en');
  });

  it('switches to Hindi, updates <html lang> and remembers the choice', async () => {
    const service = TestBed.inject(LanguageService);
    service.setLanguage('hi');
    await service.loadHindi();

    expect(service.translate('Contact Us')).toBe('संपर्क करें');
    expect(document.documentElement.lang).toBe('hi');
    expect(document.documentElement.classList.contains('lang-hi')).toBe(true);
    expect(document.title).toContain('नैबकॉन्स');
    expect(localStorage.getItem('nabcons.language')).toBe('hi');

    service.setLanguage('en');
    expect(document.documentElement.classList.contains('lang-hi')).toBe(false);
  });

  it('shows English until the Hindi dictionary has loaded', () => {
    const service = TestBed.inject(LanguageService);
    service.setLanguage('hi');
    expect(service.translate('Contact Us')).toBe('Contact Us');
  });

  it('restores the saved language on the next visit', () => {
    localStorage.setItem('nabcons.language', 'hi');
    const service = TestBed.inject(LanguageService);
    expect(service.language()).toBe('hi');
  });

  it('ignores extra whitespace and falls back to English when no translation exists', async () => {
    const service = TestBed.inject(LanguageService);
    service.setLanguage('hi');
    await service.loadHindi();

    expect(service.translate('  Contact\n     Us ')).toBe('संपर्क करें');
    expect(service.translate('Some brand-new sentence')).toBe('Some brand-new sentence');
    expect(service.translate(null)).toBe('');
  });

  it('translates messages returned by the API', async () => {
    const service = TestBed.inject(LanguageService);
    service.setLanguage('hi');
    await service.loadHindi();
    expect(service.translate('The security code is incorrect or has expired. Please enter the new code.'))
      .toContain('सुरक्षा कोड');
  });

  it('has a non-empty Hindi value for every entry', () => {
    const empty = Object.entries(HI).filter(([, hi]) => !hi.trim());
    expect(empty).toEqual([]);
    expect(Object.keys(HI).length).toBeGreaterThan(500);
  });
});
