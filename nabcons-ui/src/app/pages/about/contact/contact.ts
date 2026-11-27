import { Component, ElementRef, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { CaptchaComponent } from '../../../shared/captcha/captcha';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
interface ContactEnquiryRequest {
  title: string;
  name: string;
  companyName: string;
  email: string;
  address: string;
  country: string;
  state: string;
  isdCode: string;
  stdCode: string;
  mobileNumber: string;
  message: string;
  subscribeNewsletter: boolean;
  /** Honeypot: hidden from people, left empty. */
  website: string;
}

interface SubmissionExtras {
  captchaId: string;
  captchaAnswer: string;
}

interface PartnerEnquiryForm extends ContactEnquiryRequest {
  gstn: string;
}

export type ContactTab = 'contact' | 'partner';

/** Allowed company profile formats: PDF, Word, PowerPoint. */
export const PROFILE_EXTENSIONS = ['.pdf', '.doc', '.docx', '.ppt', '.pptx'];
export const PROFILE_MAX_BYTES = 10 * 1024 * 1024;
export const GSTN_PATTERN = '[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]';

/**
 * Field rules shared by both forms. Angular anchors these (^...$).
 * The API applies the same rules (ContactEnquiryRequest.cs).
 */
export const FIELD_PATTERNS = {
  // Letters may be English (A-Z) or Hindi (Devanagari, U+0900–U+097F).
  name: "[A-Za-z\\u0900-\\u097F][A-Za-z\\u0900-\\u097F .'\\-]{1,99}",
  company: "[A-Za-z0-9\\u0900-\\u097F][A-Za-z0-9\\u0900-\\u097F &.,'()/\\-]{0,149}",
  email: '[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}',
  place: '[A-Za-z\\u0900-\\u097F][A-Za-z\\u0900-\\u097F .()\\-]{1,99}',
  isd: '\\+?[0-9]{1,4}',
  std: '[0-9]{2,5}',
  mobileIndia: '[6-9][0-9]{9}',
  mobileOther: '[0-9]{7,15}',
  /** At least 10 characters once leading/trailing spaces are ignored. */
  message: '\\s*\\S[\\s\\S]{8,}\\S\\s*'
};

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [TranslatePipe, CommonModule, FormsModule, RouterLink, CaptchaComponent],
  templateUrl: './contact.html',
  styleUrl: './contact.scss'
})
export class Contact implements OnInit {

  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private readonly apiUrl = environment.apiUrl.replace(/\/$/, '');
  private readonly host = inject(ElementRef<HTMLElement>);

  @ViewChild('contactCaptcha') contactCaptcha?: CaptchaComponent;
  @ViewChild('partnerCaptcha') partnerCaptcha?: CaptchaComponent;

  readonly patterns = FIELD_PATTERNS;
  readonly gstnPattern = GSTN_PATTERN;
  readonly profileAccept = PROFILE_EXTENSIONS.join(',');

  activeTab: ContactTab = 'contact';

  // ----- Contact Us tab -----
  submitting = false;
  successMessage = '';
  errorMessage = '';
  contactInvalidCount = 0;
  formData: ContactEnquiryRequest = this.createEmptyContactForm();

  // ----- Partner with us tab -----
  partnerSubmitting = false;
  partnerSuccessMessage = '';
  partnerErrorMessage = '';
  partnerInvalidCount = 0;
  partnerData: PartnerEnquiryForm = this.createEmptyPartnerForm();
  companyProfile: File | null = null;
  profileError = '';
  profileTouched = false;

  ngOnInit(): void {
    const tab = this.route.snapshot.queryParamMap.get('tab');
    if (tab === 'partner') {
      this.activeTab = 'partner';
    }
  }

  selectTab(tab: ContactTab): void {
    if (this.activeTab === tab) {
      return;
    }

    this.activeTab = tab;

    // Keep the tab in the URL so "Partner with us" can be linked directly.
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: tab === 'partner' ? 'partner' : null },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }

  /** Arrow-key navigation between tabs (WAI-ARIA tabs pattern). */
  onTabKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
      return;
    }

    event.preventDefault();
    const next: ContactTab = this.activeTab === 'contact' ? 'partner' : 'contact';
    this.selectTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  }

  isIndia(country: string): boolean {
    const value = country?.trim().toLowerCase();
    return value === 'india' || value === 'भारत';
  }

  mobilePattern(country: string): string {
    return this.isIndia(country) ? FIELD_PATTERNS.mobileIndia : FIELD_PATTERNS.mobileOther;
  }

  mobileHint(country: string): string {
    return this.isIndia(country)
      ? 'Enter a valid 10-digit mobile number starting with 6, 7, 8 or 9.'
      : 'Enter a valid mobile number (7–15 digits).';
  }

  /** Counts invalid controls, marks them touched and focuses the first one. */
  private flagInvalid(form: NgForm, panelId: string, extraInvalid = 0): number {
    form.control.markAllAsTouched();

    const count =
      Object.values(form.controls).filter(c => c.invalid).length + extraInvalid;

    setTimeout(() => {
      const panel = this.host.nativeElement.querySelector(`#${panelId}`) as HTMLElement | null;
      const first = panel?.querySelector(
        'input.ng-invalid:not([type=hidden]), select.ng-invalid, textarea.ng-invalid, .file-drop.invalid input'
      ) as HTMLElement | null;
      first?.focus();
      first?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    });

    return count;
  }

  private captchaFields(captcha?: CaptchaComponent): SubmissionExtras {
    return {
      captchaId: captcha?.captchaId() ?? '',
      captchaAnswer: captcha?.answer() ?? ''
    };
  }

  // =====================================================
  // Contact Us
  // =====================================================

  private createEmptyContactForm(): ContactEnquiryRequest {
    return {
      title: '',
      name: '',
      companyName: '',
      email: '',
      address: '',
      country: 'India',
      state: '',
      isdCode: '091',
      stdCode: '',
      mobileNumber: '',
      message: '',
      subscribeNewsletter: false,
      website: ''
    };
  }

  submitEnquiry(form: NgForm): void {
    this.successMessage = '';
    this.errorMessage = '';
    this.contactInvalidCount = 0;

    if (form.invalid || !this.contactCaptcha?.captchaId()) {
      this.contactInvalidCount = this.flagInvalid(form, 'panel-contact');
      if (!this.contactCaptcha?.captchaId()) {
        this.errorMessage = 'The security code could not be loaded. Please use the refresh button.';
      }
      return;
    }

    this.submitting = true;

    const d = this.formData;
    const request: ContactEnquiryRequest & SubmissionExtras = {
      ...d,
      name: d.name.trim(),
      companyName: d.companyName.trim(),
      email: d.email.trim(),
      address: d.address.trim(),
      country: d.country.trim(),
      state: d.state.trim(),
      isdCode: d.isdCode.trim(),
      stdCode: d.stdCode.trim(),
      mobileNumber: d.mobileNumber.trim(),
      message: d.message.trim(),
      ...this.captchaFields(this.contactCaptcha)
    };

    this.http.post<{ message?: string }>(`${this.apiUrl}/public/contact-enquiries`, request).subscribe({
      next: (response) => {
        this.successMessage =
          response?.message || 'Your enquiry has been submitted successfully.';

        this.formData = this.createEmptyContactForm();
        form.resetForm(this.formData);
        this.contactCaptcha?.refresh();
        this.submitting = false;
      },
      error: (error: HttpErrorResponse) => {
        console.error('Contact enquiry submission failed:', error);
        this.errorMessage = this.readError(
          error, 'Unable to submit your enquiry. Please try again later.');
        // Security codes are single-use: always fetch a new one.
        this.contactCaptcha?.refresh();
        this.submitting = false;
      }
    });
  }

  // =====================================================
  // Partner with us
  // =====================================================

  private createEmptyPartnerForm(): PartnerEnquiryForm {
    return { ...this.createEmptyContactForm(), gstn: '' };
  }

  onGstnInput(value: string): void {
    this.partnerData.gstn = (value || '').toUpperCase().replace(/\s/g, '');
  }

  onProfileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files.length ? input.files[0] : null;

    this.profileTouched = true;
    this.profileError = this.validateProfile(file);
    this.companyProfile = this.profileError ? null : file;

    if (this.profileError) {
      input.value = '';
    }
  }

  clearProfile(input: HTMLInputElement): void {
    this.companyProfile = null;
    input.value = '';
    this.profileError = this.validateProfile(null);
  }

  validateProfile(file: File | null): string {
    if (!file) {
      return 'Please upload your company profile.';
    }

    const dot = file.name.lastIndexOf('.');
    const extension = dot >= 0 ? file.name.substring(dot).toLowerCase() : '';

    if (!PROFILE_EXTENSIONS.includes(extension)) {
      return 'Only PDF, Word (.doc, .docx) or PowerPoint (.ppt, .pptx) files are allowed.';
    }

    if (file.size === 0) {
      return 'The selected file is empty.';
    }

    if (file.size > PROFILE_MAX_BYTES) {
      return 'Company profile cannot exceed 10 MB.';
    }

    return '';
  }

  formatFileSize(bytes: number): string {
    return bytes >= 1024 * 1024
      ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  submitPartnerEnquiry(form: NgForm, fileInput: HTMLInputElement): void {
    this.partnerSuccessMessage = '';
    this.partnerErrorMessage = '';

    this.partnerInvalidCount = 0;
    this.profileTouched = true;
    this.profileError = this.validateProfile(this.companyProfile);

    if (form.invalid || this.profileError || !this.companyProfile || !this.partnerCaptcha?.captchaId()) {
      this.partnerInvalidCount = this.flagInvalid(form, 'panel-partner', this.profileError ? 1 : 0);
      if (!this.partnerCaptcha?.captchaId()) {
        this.partnerErrorMessage = 'The security code could not be loaded. Please use the refresh button.';
      }
      return;
    }

    this.partnerSubmitting = true;

    const d = this.partnerData;
    const body = new FormData();
    body.append('title', d.title);
    body.append('name', d.name.trim());
    body.append('companyName', d.companyName.trim());
    body.append('email', d.email.trim());
    body.append('address', d.address.trim());
    body.append('country', d.country.trim());
    body.append('state', d.state.trim());
    body.append('isdCode', d.isdCode.trim());
    body.append('stdCode', d.stdCode.trim());
    body.append('mobileNumber', d.mobileNumber.trim());
    body.append('message', d.message.trim());
    body.append('subscribeNewsletter', String(d.subscribeNewsletter));
    body.append('gstn', d.gstn.trim().toUpperCase());
    body.append('website', d.website);
    const captcha = this.captchaFields(this.partnerCaptcha);
    body.append('captchaId', captcha.captchaId);
    body.append('captchaAnswer', captcha.captchaAnswer);
    body.append('companyProfile', this.companyProfile, this.companyProfile.name);

    this.http.post<{ message?: string }>(`${this.apiUrl}/public/partner-enquiries`, body).subscribe({
      next: (response) => {
        this.partnerSuccessMessage =
          response?.message || 'Thank you. Your partnership request has been submitted successfully.';

        this.partnerData = this.createEmptyPartnerForm();
        form.resetForm(this.partnerData);
        this.companyProfile = null;
        this.profileError = '';
        this.profileTouched = false;
        fileInput.value = '';
        this.partnerCaptcha?.refresh();
        this.partnerSubmitting = false;
      },
      error: (error: HttpErrorResponse) => {
        console.error('Partner enquiry submission failed:', error);
        this.partnerErrorMessage = this.readError(
          error, 'Unable to submit your request. Please try again later.');
        this.partnerCaptcha?.refresh();
        this.partnerSubmitting = false;
      }
    });
  }

  /** Reads `{ message }` or ASP.NET validation `{ errors: {...} }` responses. */
  private readError(error: HttpErrorResponse, fallback: string): string {
    const body = error?.error;

    if (body?.message) {
      return body.message;
    }

    if (body?.errors && typeof body.errors === 'object') {
      const first = Object.values(body.errors as Record<string, string[]>)
        .flat()
        .find(Boolean);
      if (first) {
        return first;
      }
    }

    if (error?.status === 429) {
      return 'Too many attempts. Please wait a minute and try again.';
    }

    if (error?.status === 413) {
      return 'The uploaded file is too large. Maximum size is 10 MB.';
    }

    return fallback;
  }
}
