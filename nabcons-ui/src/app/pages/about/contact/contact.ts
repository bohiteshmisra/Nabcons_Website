import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { environment } from '../../../../environments/environment';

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
}

interface PartnerEnquiryForm extends ContactEnquiryRequest {
  gstn: string;
}

export type ContactTab = 'contact' | 'partner';

/** Allowed company profile formats: PDF, Word, PowerPoint. */
export const PROFILE_EXTENSIONS = ['.pdf', '.doc', '.docx', '.ppt', '.pptx'];
export const PROFILE_MAX_BYTES = 10 * 1024 * 1024;
export const GSTN_PATTERN = '[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './contact.html',
  styleUrl: './contact.scss'
})
export class Contact implements OnInit {

  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private readonly apiUrl = environment.apiUrl.replace(/\/$/, '');

  readonly gstnPattern = GSTN_PATTERN;
  readonly profileAccept = PROFILE_EXTENSIONS.join(',');

  activeTab: ContactTab = 'contact';

  // ----- Contact Us tab -----
  submitting = false;
  successMessage = '';
  errorMessage = '';
  formData: ContactEnquiryRequest = this.createEmptyContactForm();

  // ----- Partner with us tab -----
  partnerSubmitting = false;
  partnerSuccessMessage = '';
  partnerErrorMessage = '';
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
    return country?.trim().toLowerCase() === 'india';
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
      subscribeNewsletter: false
    };
  }

  submitEnquiry(form: NgForm): void {
    this.successMessage = '';
    this.errorMessage = '';

    if (form.invalid) {
      form.control.markAllAsTouched();
      return;
    }

    this.submitting = true;

    const request: ContactEnquiryRequest = {
      ...this.formData,
      name: this.formData.name.trim(),
      email: this.formData.email.trim(),
      mobileNumber: this.formData.mobileNumber.trim(),
      message: this.formData.message.trim()
    };

    this.http.post<{ message?: string }>(`${this.apiUrl}/public/contact-enquiries`, request).subscribe({
      next: (response) => {
        this.successMessage =
          response?.message || 'Your enquiry has been submitted successfully.';

        this.formData = this.createEmptyContactForm();
        form.resetForm(this.formData);
        this.submitting = false;
      },
      error: (error: HttpErrorResponse) => {
        console.error('Contact enquiry submission failed:', error);
        this.errorMessage = this.readError(
          error, 'Unable to submit your enquiry. Please try again later.');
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

    this.profileTouched = true;
    this.profileError = this.validateProfile(this.companyProfile);

    if (form.invalid || this.profileError || !this.companyProfile) {
      form.control.markAllAsTouched();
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
        this.partnerSubmitting = false;
      },
      error: (error: HttpErrorResponse) => {
        console.error('Partner enquiry submission failed:', error);
        this.partnerErrorMessage = this.readError(
          error, 'Unable to submit your request. Please try again later.');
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

    if (error?.status === 413) {
      return 'The uploaded file is too large. Maximum size is 10 MB.';
    }

    return fallback;
  }
}
