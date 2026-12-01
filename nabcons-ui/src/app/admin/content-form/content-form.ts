import { environment } from '../../../environments/environment';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { Content } from '../../core/services/content';
import { finalize } from 'rxjs';

@Component({
  selector: 'app-content-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './content-form.html',
  styleUrl: './content-form.scss'
})
export class ContentForm implements OnInit {
  private cdr = inject(ChangeDetectorRef);
  private readonly router = inject(Router);
  private readonly contentService = inject(Content);
  private readonly route = inject(ActivatedRoute);

  contentId: string | null = null;
  isEditMode = false;

  contentTypes = [
    'Page',
    'Project',
    'News',
    'Tender',
    'Circular',
    'Career',
    'Client',
    'Testimonial'
  ];

  selectedType = 'Page';

  title = '';
  slug = '';
  summary = '';
  body = '';
  state = '';
  featuredImage = '';
  releaseDate = '';
  expiryDate = '';
  documentUrl = '';
  
  selectedPdfName = '';
  isUploadingPdf = false;
  pdfUploadError = '';
  
  readonly environment = environment;

  selectedImageName = '';
  imagePreview = '';
  isUploadingImage = false;
  imageUploadError = '';

  websiteUrl = '';
  displayOrder = 0;
  isActive = true;

  isSubmitting = false;
  successMessage = '';
  errorMessage = '';

  ngOnInit(): void {
    this.contentId = this.route.snapshot.paramMap.get('id');
    this.isEditMode = !!this.contentId;

    if (this.contentId) {
      this.loadContent(this.contentId);
    }
  }

  loadContent(id: string): void {
    this.contentService.getContentById(id).subscribe({
      next: (content) => {
        this.selectedType = content.contentType || 'Page';
        this.title = content.title || '';
        this.slug = content.slug || '';
        this.summary = content.summary || '';
        this.body = content.body || '';
        this.state = content.state || '';
        this.featuredImage = content.featuredImage || '';
        this.releaseDate = content.releaseDate
          ? content.releaseDate.substring(0, 10)
          : '';
        
        this.expiryDate = content.expiryDate
          ? content.expiryDate.substring(0, 10)
          : '';
        
        this.documentUrl = content.documentUrl || '';
        
        if (this.documentUrl) {
          this.selectedPdfName =
            this.documentUrl.split('/').pop() || 'Uploaded PDF';
        }
        this.displayOrder = content.displayOrder ?? 0;
        this.isActive = content.isActive ?? true;

        if (this.selectedType === 'Client') {
          this.websiteUrl = content.body || '';
        }

        if (this.featuredImage) {
          this.imagePreview = `${environment.apiBaseUrl}${this.featuredImage}`;
        }
      },
      error: (error: any) => {
        this.errorMessage =
          error?.error?.message || 'Unable to load content details.';
      }
    });
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) return;

    this.imageUploadError = '';

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      this.imageUploadError = 'Only JPG, PNG and WebP images are allowed.';
      input.value = '';
      return;
    }

    this.selectedImageName = file.name;
    this.isUploadingImage = true;

    this.contentService.uploadImage(file).subscribe({
      next: (response: { imageUrl: string }) => {
        this.featuredImage = response.imageUrl;
        this.imagePreview = `${environment.apiBaseUrl}${response.imageUrl}`;
        this.isUploadingImage = false;
      },
      error: (error: any) => {
        this.isUploadingImage = false;
        this.selectedImageName = '';
        this.imageUploadError =
          error?.error?.message || 'Image upload failed. Please try again.';
      }
    });

    input.value = '';
  }
  

onPdfSelected(event: Event): void {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];

  if (!file) {
    return;
  }

  this.pdfUploadError = '';

  // Validate PDF file
  if (
    file.type !== 'application/pdf' &&
    !file.name.toLowerCase().endsWith('.pdf')
  ) {
    this.pdfUploadError = 'Please select a valid PDF file.';
    input.value = '';
    return;
  }

  // Maximum file size: 10 MB
  if (file.size > 10 * 1024 * 1024) {
    this.pdfUploadError = 'PDF file size must not exceed 10 MB.';
    input.value = '';
    return;
  }

  this.selectedPdfName = file.name;
  this.isUploadingPdf = true;
  this.documentUrl = '';

 this.contentService.uploadPdf(file)
  .pipe(
    finalize(() => {
      this.isUploadingPdf = false;
    })
  )
  this.contentService.uploadPdf(file)
  .subscribe({
    next: (response: any) => {
      this.documentUrl = response?.documentUrl || '';
      this.isUploadingPdf = false;

      if (!this.documentUrl) {
        this.pdfUploadError =
          'PDF uploaded, but the document URL was not returned.';
      }

      this.cdr.detectChanges();
    },

    error: (error: any) => {
      this.isUploadingPdf = false;
      this.pdfUploadError =
        error?.error?.message ||
        'PDF upload failed. Please try again.';

      this.cdr.detectChanges();
    }
  });
}


getPdfUrl(path: string): string {
  if (!path) {
    return '';
  }

  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }

  // Remove /api from the API base URL
  const apiBaseUrl = environment.apiUrl.replace(/\/api\/?$/, '');

  return `${apiBaseUrl}${path.startsWith('/') ? '' : '/'}${path}`;
}

  private makeSlug(source: string): string {
    const base = source
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 55) || 'content';

    return `${base}-${Date.now().toString(36)}`;
  }

  onSubmit(): void {
  if (
    this.isSubmitting ||
    this.isUploadingImage ||
    this.isUploadingPdf
  ) return;
const isTenderOrCircular =
  this.selectedType === 'Tender' ||
  this.selectedType === 'Circular';

if (isTenderOrCircular) {
  if (!this.releaseDate) {
    this.errorMessage = 'Please select the release date.';
    return;
  }

  if (!this.expiryDate) {
    this.errorMessage = 'Please select the last date.';
    return;
  }

  if (this.expiryDate < this.releaseDate) {
    this.errorMessage =
      'Expiry date cannot be earlier than release date.';
    return;
  }

  if (!this.documentUrl.trim()) {
    this.errorMessage = 'Please upload the PDF.';
    return;
  }
}
    const isTestimonial = this.selectedType === 'Testimonial';

    if (isTestimonial) {
      if (!this.featuredImage.trim()) {
        this.errorMessage = 'Please upload a testimonial image.';
        return;
      }

      if (!this.body.trim()) {
        this.errorMessage = 'Please enter the testimonial message.';
        return;
      }
    } else {
      if (!this.title.trim()) {
        this.errorMessage = 'Please enter the title.';
        return;
      }

      if (this.selectedType !== 'Client' && !this.body.trim()) {
        this.errorMessage = 'Please enter the content body.';
        return;
      }

      if (this.selectedType === 'Client' && !this.websiteUrl.trim()) {
        this.errorMessage = 'Please enter the client website URL.';
        return;
      }

      if (this.selectedType === 'Project' && !this.state.trim()) {
        this.errorMessage = 'Please enter the project state.';
        return;
      }
    }

    const testimonialMessage = this.body.trim();
    const request = {
      contentType: this.selectedType,
      title: isTestimonial
        ? testimonialMessage.slice(0, 100)
        : this.title.trim(),
      slug: this.isEditMode && this.slug
        ? this.slug
        : this.makeSlug(isTestimonial ? testimonialMessage : this.title),
      summary: isTestimonial ? '' : this.summary.trim(),
      body: this.selectedType === 'Client'
        ? this.websiteUrl.trim()
        : this.body.trim(),
      featuredImage: this.featuredImage.trim() || undefined,
     state: this.selectedType === 'Project'
  ? this.state.trim()
  : undefined,

// Tenders & Circulars fields
releaseDate: isTenderOrCircular ? this.releaseDate : undefined,
expiryDate: isTenderOrCircular ? this.expiryDate : undefined,
documentUrl: isTenderOrCircular
  ? this.documentUrl.trim() || undefined
  : undefined,

displayOrder: Number(this.displayOrder),
isActive: this.isActive
    };

    this.isSubmitting = true;
    this.errorMessage = '';
    this.successMessage = '';

    const saveRequest = this.isEditMode && this.contentId
      ? this.contentService.updateContent(this.contentId, request)
      : this.contentService.createContent(request);

    saveRequest.subscribe({
      next: (response: any) => {
        const id = this.isEditMode ? this.contentId : response?.contentId;

        if (!id) {
          this.isSubmitting = false;
          this.errorMessage = 'Content saved, but content ID was not returned.';
          return;
        }

        this.contentService.submitForApproval(id).subscribe({
          next: (approvalResponse: any) => {
            this.isSubmitting = false;
            this.successMessage =
              approvalResponse?.message ||
              'Content submitted successfully for Publisher approval.';
            alert(this.successMessage);
            this.router.navigate(['/admin/content']);
          },
          error: (error: any) => {
            this.isSubmitting = false;
            this.errorMessage =
              error?.error?.message ||
              'Content was saved, but submission for approval failed.';
          }
        });
      },
      error: (error: any) => {
        this.isSubmitting = false;
        this.errorMessage =
          error?.error?.message || 'Unable to save content. Please try again.';
      }
    });
  }

  goBack(): void {
    this.router.navigate(['/admin/content']);
  }
}
