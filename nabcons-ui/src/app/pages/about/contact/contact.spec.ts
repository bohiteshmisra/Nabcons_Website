import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Contact, FIELD_PATTERNS } from './contact';
import { LanguageService } from '../../../core/i18n/language.service';

describe('Contact page', () => {
  let fixture: ComponentFixture<Contact>;
  let component: Contact;
  let http: HttpTestingController;
  let el: HTMLElement;

  beforeEach(async () => {
    localStorage.removeItem('nabcons.language');
    await TestBed.configureTestingModule({
      imports: [Contact],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Contact);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    el = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    fixture.detectChanges();
    flushCaptchas();
    fixture.detectChanges();
  });

  afterEach(() => {
    flushCaptchas();
    http.verify();
  });

  let captchaCounter = 0;
  /** Answers every pending captcha request with a fake challenge. */
  function flushCaptchas(): number {
    const pending = http.match(r => r.url.endsWith('/public/captcha'));
    pending.forEach(r => r.flush({
      captchaId: `cap-${++captchaCounter}`,
      image: 'data:image/svg+xml;base64,PHN2Zy8+',
      expiresInSeconds: 300
    }));
    return pending.length;
  }

  /** Full-anchored match, as Angular's pattern validator does. */
  const matches = (pattern: string, value: string) =>
    new RegExp(`^(?:${pattern})$`).test(value);

  const file = (name: string, size = 1024) =>
    new File([new Uint8Array(size)], name);

  it('shows two tabs with Contact Us selected by default', () => {
    const tabs = el.querySelectorAll('[role="tab"]');
    expect(tabs.length).toBe(2);
    expect(tabs[0].textContent?.trim()).toBe('Contact Us');
    expect(tabs[1].textContent?.trim()).toBe('Partner with us');
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    expect((el.querySelector('#panel-contact') as HTMLElement).hidden).toBe(false);
    expect((el.querySelector('#panel-partner') as HTMLElement).hidden).toBe(true);
  });

  it('switches to the Partner with us tab', () => {
    (el.querySelector('#tab-partner') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(component.activeTab).toBe('partner');
    expect((el.querySelector('#panel-partner') as HTMLElement).hidden).toBe(false);
    expect((el.querySelector('#panel-contact') as HTMLElement).hidden).toBe(true);
  });

  it('partner form has every contact field plus GSTN and company profile', () => {
    const contactNames = Array.from(
      el.querySelectorAll('#panel-contact [name]')).map(x => x.getAttribute('name'));
    const partnerNames = Array.from(
      el.querySelectorAll('#panel-partner [name]')).map(x => x.getAttribute('name'));

    for (const name of contactNames) {
      expect(partnerNames).toContain(name);
    }
    expect(partnerNames).toContain('gstn');
    expect(partnerNames).toContain('companyProfile');

    const fileInput = el.querySelector('#p-companyProfile') as HTMLInputElement;
    expect(fileInput.type).toBe('file');
    expect(fileInput.accept).toBe('.pdf,.doc,.docx,.ppt,.pptx');
  });

  it('accepts PDF, Word and PowerPoint profiles', () => {
    for (const name of ['a.pdf', 'b.doc', 'c.DOCX', 'd.ppt', 'e.pptx']) {
      expect(component.validateProfile(file(name))).toBe('');
    }
  });

  it('rejects other file types, empty files and files over 10 MB', () => {
    expect(component.validateProfile(null)).toContain('upload');
    expect(component.validateProfile(file('virus.exe'))).toContain('Only PDF');
    expect(component.validateProfile(file('image.png'))).toContain('Only PDF');
    expect(component.validateProfile(file('empty.pdf', 0))).toContain('empty');
    expect(component.validateProfile(file('big.pdf', 10 * 1024 * 1024 + 1))).toContain('10 MB');
  });

  it('uppercases GSTN input and requires it only for India', () => {
    component.onGstnInput('07aaacn1234a1z5 ');
    expect(component.partnerData.gstn).toBe('07AAACN1234A1Z5');
    expect(component.isIndia('India')).toBe(true);
    expect(component.isIndia(' india ')).toBe(true);
    expect(component.isIndia('Kenya')).toBe(false);
  });

  it('does not submit the partner form without a company profile', () => {
    component.selectTab('partner');
    fixture.detectChanges();

    (el.querySelector('#panel-partner form') as HTMLFormElement)
      .dispatchEvent(new Event('submit'));

    http.expectNone('/api/public/partner-enquiries');
    expect(component.profileError).toContain('upload');
  });

  it('posts the partner form as multipart data with the file', async () => {
    component.selectTab('partner');
    fixture.detectChanges();

    const fill = (id: string, value: string) => {
      const input = el.querySelector(id) as HTMLInputElement | HTMLSelectElement;
      input.value = value;
      input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input'));
    };
    fill('#p-title', 'Mr.');
    fill('#p-name', 'Ravi Kumar');
    fill('#p-email', 'ravi@example.com');
    fill('#p-state', 'Delhi');
    fill('#p-mobileNumber', '9876543210');
    fill('#p-message', 'We would like to partner.');
    fill('#p-gstn', '07aaacn1234a1z5');
    fill('#p-captcha', 'k7mz3');
    component.companyProfile = file('profile.pdf');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    (el.querySelector('#panel-partner form') as HTMLFormElement)
      .dispatchEvent(new Event('submit'));

    const req = http.expectOne(r => r.url.endsWith('/public/partner-enquiries'));
    expect(req.request.method).toBe('POST');

    const body = req.request.body as FormData;
    expect(body instanceof FormData).toBe(true);
    expect(body.get('gstn')).toBe('07AAACN1234A1Z5');
    expect(body.get('email')).toBe('ravi@example.com');
    expect((body.get('companyProfile') as File).name).toBe('profile.pdf');
    expect(body.get('captchaId')).toBe(component.partnerCaptcha!.captchaId());
    expect(body.get('captchaAnswer')).toBe('K7MZ3');
    expect(body.get('website')).toBe('');

    req.flush({ message: 'Thank you for your interest.' });
    expect(component.partnerSuccessMessage).toBe('Thank you for your interest.');
    expect(component.companyProfile).toBeNull();
    // A fresh security code is requested after every submission.
    expect(flushCaptchas()).toBe(1);
  });

  it('shows the server message when the partner submission is rejected', () => {
    component.selectTab('partner');
    Object.assign(component.partnerData, {
      title: 'Mr.', name: 'A', email: 'a@b.com', country: 'India',
      state: 'Delhi', mobileNumber: '9876543210', message: 'Hello there', gstn: '07AAACN1234A1Z5'
    });
    component.companyProfile = file('p.pdf');

    component.submitPartnerEnquiry(
      { invalid: false, control: { markAllAsTouched() {} } } as never,
      document.createElement('input'));

    http.expectOne(r => r.url.endsWith('/public/partner-enquiries'))
      .flush({ message: 'Bad file' }, { status: 400, statusText: 'Bad Request' });

    expect(component.partnerErrorMessage).toBe('Bad file');
    expect(component.partnerSubmitting).toBe(false);
    expect(flushCaptchas()).toBe(1);
  });

  it('shows a security code on both tabs', () => {
    expect(el.querySelector('#panel-contact app-captcha img')).toBeTruthy();
    expect(el.querySelector('#panel-partner app-captcha img')).toBeTruthy();
    expect(el.querySelector('#c-captcha')).toBeTruthy();
    expect(el.querySelector('#p-captcha')).toBeTruthy();
  });

  it('blocks the contact form until the security code is entered', async () => {
    const fill = (id: string, value: string) => {
      const input = el.querySelector(id) as HTMLInputElement | HTMLSelectElement;
      input.value = value;
      input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input'));
    };
    fill('#title', 'Dr.');
    fill('#name', 'Anita Sharma');
    fill('#email', 'anita@example.com');
    fill('#state', 'Delhi');
    fill('#mobileNumber', '9876543210');
    fill('#message', 'Please share details of your services.');
    fixture.detectChanges();
    await fixture.whenStable();

    const form = el.querySelector('#panel-contact form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    http.expectNone(r => r.url.endsWith('/public/contact-enquiries'));
    expect(component.contactInvalidCount).toBe(1);
    expect(el.querySelector('#panel-contact')!.textContent)
      .toContain('Please correct the highlighted fields');

    fill('#c-captcha', 'ab2cd');
    fixture.detectChanges();
    await fixture.whenStable();
    form.dispatchEvent(new Event('submit'));

    const req = http.expectOne(r => r.url.endsWith('/public/contact-enquiries'));
    expect(req.request.body.captchaAnswer).toBe('AB2CD');
    expect(req.request.body.captchaId).toBe(component.contactCaptcha!.captchaId());
    req.flush({ message: 'Thanks' });
    expect(component.successMessage).toBe('Thanks');
  });

  it('applies the field rules', () => {
    const p = FIELD_PATTERNS;
    expect(matches(p.name, "Ravi O'Neil-Kumar")).toBe(true);
    expect(matches(p.name, 'R')).toBe(false);
    expect(matches(p.name, 'Ravi123')).toBe(false);
    expect(matches(p.name, '<script>')).toBe(false);

    expect(matches(p.email, 'a.b@nabard.org')).toBe(true);
    expect(matches(p.email, 'a@b')).toBe(false);

    expect(matches(p.company, 'Acme Agritech (P) Ltd.')).toBe(true);
    expect(matches(p.company, 'Acme <b>')).toBe(false);

    expect(matches(p.place, 'Uttar Pradesh')).toBe(true);
    expect(matches(p.place, 'Delhi 110001')).toBe(false);

    expect(matches(p.isd, '091')).toBe(true);
    expect(matches(p.isd, '+91')).toBe(true);
    expect(matches(p.isd, '91a')).toBe(false);
    expect(matches(p.std, '011')).toBe(true);
    expect(matches(p.std, '1')).toBe(false);

    expect(matches(p.message, '  Need information  ')).toBe(true);
    expect(matches(p.message, '   short    ')).toBe(false);
  });

  it('requires a 10-digit Indian mobile number for India', () => {
    expect(matches(component.mobilePattern('India'), '9876543210')).toBe(true);
    expect(matches(component.mobilePattern('India'), '5876543210')).toBe(false);
    expect(matches(component.mobilePattern('India'), '98765')).toBe(false);
    expect(matches(component.mobilePattern('Kenya'), '254712345')).toBe(true);
  });

  it('shows the page in Hindi when Hindi is selected', async () => {
    TestBed.inject(LanguageService).setLanguage('hi');
    await TestBed.inject(LanguageService).loadHindi();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const tabs = Array.from(el.querySelectorAll('[role="tab"]')).map(t => t.textContent?.trim());
    expect(tabs).toEqual(['संपर्क करें', 'हमारे साथ साझेदारी करें']);
    expect(el.querySelector('#panel-contact label[for="name"]')?.textContent?.trim()).toBe('नाम *');
    expect((el.querySelector('#name') as HTMLInputElement).placeholder).toBe('नाम दर्ज करें');
    expect(el.querySelector('#panel-contact app-captcha label')?.textContent?.trim()).toBe('सुरक्षा कोड *');

    TestBed.inject(LanguageService).setLanguage('en');
    fixture.detectChanges();
    expect(el.querySelector('#tab-contact')?.textContent?.trim()).toBe('Contact Us');
  });

  it('accepts names and states typed in Hindi', () => {
    expect(matches(FIELD_PATTERNS.name, 'रवि कुमार')).toBe(true);
    expect(matches(FIELD_PATTERNS.place, 'उत्तर प्रदेश')).toBe(true);
    expect(component.isIndia('भारत')).toBe(true);
  });
});

