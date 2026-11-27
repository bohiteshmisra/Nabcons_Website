
import {
  Component,
  OnInit,
  inject,
  HostListener,
  ChangeDetectorRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  Gallery,
  PublicGallerySection,
  GalleryImage
} from '../../../core/services/gallery';
import { environment } from '../../../../environments/environment';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
@Component({
  selector: 'app-image-gallery',
  standalone: true,
  imports: [TranslatePipe, CommonModule],
  templateUrl: './image-gallery.html',
  styleUrl: './image-gallery.scss'
})
export class ImageGallery implements OnInit {

  private galleryService = inject(Gallery);
  private cdr = inject(ChangeDetectorRef);

  sections: PublicGallerySection[] = [];

  loading = true;
  errorMessage = '';

  selectedImage: GalleryImage | null = null;
  selectedSectionTitle = '';

  private readonly imageBaseUrl = new URL(environment.apiUrl, window.location.origin).origin;

  ngOnInit(): void {
    this.loadGallery();
  }

  loadGallery(): void {
    this.loading = true;
    this.errorMessage = '';

    this.galleryService.getPublicGallery().subscribe({
      next: response => {
        this.sections = (response.records ?? [])
          .map(section => ({
            ...section,
            images: [...(section.images ?? [])].sort(
              (a, b) => a.displayOrder - b.displayOrder
            )
          }))
          .sort((a, b) => a.displayOrder - b.displayOrder);

        this.loading = false;
        this.cdr.markForCheck();
      },
      error: error => {
        this.loading = false;
        this.cdr.markForCheck();
        this.errorMessage =
          error.error?.message || 'Unable to load the image gallery.';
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

  openLightbox(image: GalleryImage, sectionTitle: string): void {
    this.selectedImage = image;
    this.selectedSectionTitle = sectionTitle;
    document.body.style.overflow = 'hidden';
  }

  closeLightbox(): void {
    this.selectedImage = null;
    this.selectedSectionTitle = '';
    document.body.style.overflow = '';
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.selectedImage) {
      this.closeLightbox();
    }
  }
}
