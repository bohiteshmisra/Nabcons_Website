import { Component, ViewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CaptchaComponent } from './captcha';

@Component({
  standalone: true,
  imports: [FormsModule, CaptchaComponent],
  template: `<form #f="ngForm"><app-captcha #cap inputId="test-captcha"></app-captcha></form>`
})
class HostComponent {
  @ViewChild('cap') cap!: CaptchaComponent;
}

describe('CaptchaComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('loads a captcha image on start', () => {
    http.expectOne(r => r.url.endsWith('/public/captcha'))
      .flush({ captchaId: 'id-1', image: 'data:image/svg+xml;base64,PHN2Zy8+', expiresInSeconds: 300 });
    fixture.detectChanges();

    const cap = fixture.componentInstance.cap;
    expect(cap.captchaId()).toBe('id-1');
    expect(fixture.nativeElement.querySelector('app-captcha img')).toBeTruthy();
  });

  it('refresh clears the answer and loads a new code', () => {
    http.expectOne(r => r.url.endsWith('/public/captcha'))
      .flush({ captchaId: 'id-1', image: 'data:image/svg+xml;base64,PHN2Zy8+', expiresInSeconds: 300 });

    const cap = fixture.componentInstance.cap;
    cap.onAnswerInput('ab 1-c');
    expect(cap.answer()).toBe('AB1C');

    cap.refresh();
    expect(cap.answer()).toBe('');
    http.expectOne(r => r.url.endsWith('/public/captcha'))
      .flush({ captchaId: 'id-2', image: 'data:image/svg+xml;base64,PHN2Zy8+', expiresInSeconds: 300 });
    expect(cap.captchaId()).toBe('id-2');
  });

  it('shows an error when the code cannot be loaded', () => {
    http.expectOne(r => r.url.endsWith('/public/captcha'))
      .flush('down', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(fixture.componentInstance.cap.loadError()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Could not load the security code');
  });
});
