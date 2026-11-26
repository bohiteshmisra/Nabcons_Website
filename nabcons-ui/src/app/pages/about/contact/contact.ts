
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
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

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './contact.html',
  styleUrl: './contact.scss'
})
export class Contact {

  private readonly apiUrl = environment.apiUrl;

  submitting = false;
  successMessage = '';
  errorMessage = '';

  formData: ContactEnquiryRequest = this.createEmptyForm();

  constructor(private http: HttpClient) {}

  private createEmptyForm(): ContactEnquiryRequest {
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

    const endpoint =
      `${this.apiUrl.replace(/\/$/, '')}/public/contact-enquiries`;

    this.http.post<any>(endpoint, request).subscribe({

      next: (response) => {
        this.successMessage =
          response.message ||
          'Your enquiry has been submitted successfully.';

        this.formData = this.createEmptyForm();
        form.resetForm(this.formData);
        this.submitting = false;
      },

      error: (error) => {
        console.error('Contact enquiry submission failed:', error);

        this.errorMessage =
          error.error?.message ||
          'Unable to submit your enquiry. Please try again later.';

        this.submitting = false;
      }

    });
  }
}
