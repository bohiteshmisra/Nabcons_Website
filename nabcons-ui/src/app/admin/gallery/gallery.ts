
import {
  Component,
  OnInit,
  inject,
  ChangeDetectorRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  Gallery,
  GallerySection,
  GalleryImage,
  GallerySectionRequest,
  GalleryImageUpdateRequest
} from '../../core/services/gallery';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-gallery',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './gallery.html',
  styleUrl: './gallery.scss'
})
export class GalleryComponent implements OnInit {

  private galleryService = inject(Gallery);
  private cdr = inject(ChangeDetectorRef);

  sections: GallerySection[] = [];
  images: GalleryImage[] = [];

  selectedSection: GallerySection | null = null;

  loading = false;
  saving = false;
  uploading = false;

  errorMessage = '';
  successMessage = '';

  showSectionForm = false;
  editingSectionId: string | null = null;

  sectionForm: GallerySectionRequest = {
    title: '',
    description: '',
    displayOrder: 1
  };

  selectedFiles: File[] = [];

  editingImageId: string | null = null;

  imageForm: GalleryImageUpdateRequest = {
    caption: '',
    altText: '',
    displayOrder: 1
  };

  private readonly imageBaseUrl = new URL(environment.apiUrl, window.location.origin).origin;

  ngOnInit(): void {
    this.loadSections();
  }

  loadSections(): void {
    this.loading = true;
    this.errorMessage = '';

    this.galleryService.getSections().subscribe({
      next: response => {
        this.sections = response.records ?? [];
        this.cdr.detectChanges();
        this.loading = false;

        if (this.selectedSection) {
          const updated = this.sections.find(
            section => section.id === this.selectedSection?.id
          );

          if (updated) {
            this.selectedSection = updated;
          } else {
            this.selectedSection = null;
            this.images = [];
          }
        }
      },
      error: error => {
        this.loading = false;
        this.errorMessage =
          error.error?.message || 'Unable to load gallery sections.';
      }
    });
  }

  openCreateForm(): void {
    this.editingSectionId = null;

    this.sectionForm = {
      title: '',
      description: '',
      displayOrder: this.sections.length + 1
    };

    this.showSectionForm = true;
    this.clearMessages();
  }

  openEditForm(section: GallerySection): void {
    this.editingSectionId = section.id;

    this.sectionForm = {
      title: section.title,
      description: section.description ?? '',
      displayOrder: section.displayOrder
    };

    this.showSectionForm = true;
    this.clearMessages();
  }

  closeSectionForm(): void {
    this.showSectionForm = false;
    this.editingSectionId = null;
  }

  saveSection(): void {
    if (!this.sectionForm.title.trim()) {
      this.errorMessage = 'Please enter a section title.';
      return;
    }

    this.saving = true;
    this.clearMessages();

    const request: GallerySectionRequest = {
      ...this.sectionForm,
      title: this.sectionForm.title.trim(),
      description: this.sectionForm.description.trim()
    };

    const operation = this.editingSectionId
      ? this.galleryService.updateSection(this.editingSectionId, request)
      : this.galleryService.createSection(request);

    operation.subscribe({
      next: () => {
  this.saving = false;
  this.cdr.detectChanges();
  this.showSectionForm = false;
        this.successMessage = this.editingSectionId
          ? 'Gallery section updated successfully.'
          : 'Gallery section created successfully.';

        this.editingSectionId = null;
        this.loadSections();
      },
      error: error => {
  this.saving = false;
  this.cdr.detectChanges();
  this.errorMessage =
          error.error?.message || 'Unable to save gallery section.';
      }
    });
  }

  selectSection(section: GallerySection): void {
    this.selectedSection = section;
    this.images = [];
    this.selectedFiles = [];
    this.editingImageId = null;
    this.clearMessages();
    this.loadImages(section.id);
  }

  loadImages(sectionId: string): void {
    this.loading = true;

    this.galleryService.getImages(sectionId).subscribe({
      next: response => {
        this.images = response.records ?? [];
        this.cdr.detectChanges();
        this.loading = false;
      },
      error: error => {
        this.loading = false;
        this.errorMessage =
          error.error?.message || 'Unable to load gallery images.';
      }
    });
  }

  togglePublish(section: GallerySection): void {
    const action = section.isPublished ? 'unpublish' : 'publish';

    if (!confirm(`Are you sure you want to ${action} this section?`)) {
      return;
    }

    this.galleryService
      .updatePublishStatus(section.id, !section.isPublished)
      .subscribe({
        next: () => {
          this.successMessage = `Section ${action}ed successfully.`;
          this.loadSections();
        },
        error: error => {
          this.errorMessage =
            error.error?.message || `Unable to ${action} section.`;
        }
      });
  }

  deleteSection(section: GallerySection): void {
    if (!confirm(
      `Delete "${section.title}" and all its images? This cannot be undone.`
    )) {
      return;
    }

    this.galleryService.deleteSection(section.id).subscribe({
      next: () => {
        if (this.selectedSection?.id === section.id) {
          this.selectedSection = null;
          this.images = [];
        }

        this.successMessage = 'Gallery section deleted successfully.';
        this.loadSections();
      },
      error: error => {
        this.errorMessage =
          error.error?.message || 'Unable to delete gallery section.';
      }
    });
  }

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

    const invalidFile = files.find(
      file => !allowedTypes.includes(file.type) || file.size > 5 * 1024 * 1024
    );

    if (invalidFile) {
      this.errorMessage =
        'Only JPG, PNG and WebP images up to 5 MB each are allowed.';
      input.value = '';
      this.selectedFiles = [];
      return;
    }

    if (this.images.length + files.length > 20) {
      this.errorMessage = 'A section can contain at most 20 images per upload.';
      input.value = '';
      this.selectedFiles = [];
      return;
    }

    this.selectedFiles = files;
    this.clearMessages();
  }

  uploadImages(): void {
    if (!this.selectedSection || this.selectedFiles.length === 0) {
      this.errorMessage = 'Please select at least one image.';
      return;
    }

    this.uploading = true;
    this.clearMessages();

    this.galleryService
      .uploadImages(this.selectedSection.id, this.selectedFiles)
      .subscribe({
        next: () => {
  this.uploading = false;
  this.selectedFiles = [];
  this.successMessage = 'Images uploaded successfully.';

  this.cdr.detectChanges();

  this.loadImages(this.selectedSection!.id);
},
        error: error => {
  this.uploading = false;
  this.errorMessage =
    error.error?.message || 'Unable to upload images.';

  this.cdr.detectChanges();
}
      });
  }

  editImage(image: GalleryImage): void {
    this.editingImageId = image.id;

    this.imageForm = {
      caption: image.caption ?? '',
      altText: image.altText ?? '',
      displayOrder: image.displayOrder
    };
  }

  cancelImageEdit(): void {
    this.editingImageId = null;
  }

  saveImage(image: GalleryImage): void {
    if (!this.selectedSection) {
      return;
    }

    this.saving = true;

    const request: GalleryImageUpdateRequest = {
      caption: this.imageForm.caption?.trim() || null,
      altText: this.imageForm.altText?.trim() || null,
      displayOrder: Number(this.imageForm.displayOrder)
    };

    this.galleryService
      .updateImage(this.selectedSection.id, image.id, request)
      .subscribe({
        next: () => {
          this.saving = false;
          this.editingImageId = null;
          this.successMessage = 'Image details updated successfully.';
          this.loadImages(this.selectedSection!.id);
        },
        error: error => {
          this.saving = false;
          this.errorMessage =
            error.error?.message || 'Unable to update image details.';
        }
      });
  }

  deleteImage(image: GalleryImage): void {
    if (!this.selectedSection) {
      return;
    }

    if (!confirm('Are you sure you want to delete this image?')) {
      return;
    }

    this.galleryService
      .deleteImage(this.selectedSection.id, image.id)
      .subscribe({
        next: () => {
          this.successMessage = 'Image deleted successfully.';
          this.loadImages(this.selectedSection!.id);
        },
        error: error => {
          this.errorMessage =
            error.error?.message || 'Unable to delete image.';
        }
      });
  }

  getImageUrl(url: string): string {
    if (!url) {
      return '';
    }

    return url.startsWith('http')
      ? url
      : `${this.imageBaseUrl}${url}`;
  }

  clearMessages(): void {
    this.errorMessage = '';
    this.successMessage = '';
  }
}
