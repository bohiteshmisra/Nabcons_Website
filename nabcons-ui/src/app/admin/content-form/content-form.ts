import { environment } from '../../../environments/environment';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Component, inject, OnInit } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { Content } from '../../core/services/content';

@Component({
  selector: 'app-content-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './content-form.html',
  styleUrl: './content-form.scss'
})
export class ContentForm implements OnInit {

  private router = inject(Router);
  private contentService = inject(Content);
  private route = inject(ActivatedRoute);

 contentId: string | null = null;
 isEditMode = false;

  contentTypes = [
    'Page',
    'Project',
    'News',
    'Tender',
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
  selectedImageName = '';
imagePreview = '';
isUploadingImage = false;
imageUploadError = '';

  // Client and Testimonial fields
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

      this.selectedType = content.contentType;
      this.title = content.title;
      this.slug = content.slug;
      this.summary = content.summary || '';
      this.body = content.body || '';
      this.state = content.state || '';
      this.featuredImage = content.featuredImage || '';
      this.displayOrder = content.displayOrder ?? 0;
      this.isActive = content.isActive ?? true;

      if (this.selectedType === 'Client') {
        this.websiteUrl = content.body || '';
      }

      if (this.featuredImage) {
        this.imagePreview =
          `${environment.apiBaseUrl}${this.featuredImage}`;
      }
    },

    error: (error) => {
      this.errorMessage =
        error?.error?.message ||
        'Unable to load content details.';
    }

  });
}
onImageSelected(event: Event): void {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];

  if (!file) return;

  this.imageUploadError = '';

  const allowedTypes = [
    'image/jpeg',
    'image/png',
    'image/webp'
  ];

  if (!allowedTypes.includes(file.type)) {
    this.imageUploadError =
      'Only JPG, PNG and WebP images are allowed.';
    input.value = '';
    return;
  }

  this.selectedImageName = file.name;
  this.isUploadingImage = true;

  // Prevent saving an old image if a replacement upload fails.
  this.featuredImage = '';
  this.imagePreview = '';

  this.contentService.uploadImage(file).subscribe({
    next: (response: { imageUrl: string }) => {
      this.featuredImage = response.imageUrl;

      // Angular runs on port 4200, while images
      // are served by the API on port 5139.
      this.imagePreview =
        `${environment.apiBaseUrl}${response.imageUrl}`;

      this.isUploadingImage = false;
    },

    error: (error: any) => {
      this.isUploadingImage = false;
      this.selectedImageName = '';
      this.imageUploadError =
        error?.error?.message ||
        'Image upload failed. Please try again.';
    }
  });

  input.value = '';
}

  onSubmit(): void {

    if (this.isSubmitting || this.isUploadingImage) return;

    if (
      !this.title.trim() ||
      !this.slug.trim()
    ) {
      this.errorMessage = 'Please enter the title and slug.';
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

    const request = {
      contentType: this.selectedType,
      title: this.title.trim(),
      slug: this.slug.trim().toLowerCase(),
      summary: this.summary.trim(),

      // Client website URL is stored in Body.
      // Testimonial quote is stored in Body.
      body: this.selectedType === 'Client'
        ? this.websiteUrl.trim()
        : this.body.trim(),

      featuredImage: this.featuredImage.trim() || undefined,

      state: this.selectedType === 'Project'
        ? this.state.trim()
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

    // Get ID of newly created content or edited content
    const id = this.isEditMode
      ? this.contentId
      : response?.contentId;

    if (!id) {
      this.isSubmitting = false;
      this.errorMessage = 'Content saved, but content ID was not returned.';
      return;
    }

    // Submit both new and edited content for Publisher approval
    this.contentService.submitForApproval(id).subscribe({

      next: (approvalResponse: any) => {

        this.isSubmitting = false;

        alert(
          approvalResponse?.message ||
          'Content submitted successfully for Publisher approval.'
        );

        this.router.navigate(['/admin/content']);
      },

      error: (error: any) => {

        this.isSubmitting = false;

        this.errorMessage =
          error?.error?.message ||
          'Content was saved, but submission for approval failed.';

        alert(this.errorMessage);
      }

    });

  },

  error: (error: any) => {

    this.isSubmitting = false;

    this.errorMessage =
      error?.error?.message ||
      'Unable to save content. Please try again.';

  }

});
}

  goBack(): void {
    this.router.navigate(['/admin/content']);
  }
}
