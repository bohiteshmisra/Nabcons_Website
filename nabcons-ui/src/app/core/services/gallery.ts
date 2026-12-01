
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Auth } from './auth';

export interface GallerySection {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  displayOrder: number;
  isPublished: boolean;
  createdAt?: string;
}

export interface GalleryImage {
  id: string;
  sectionId: string;
  imageUrl: string;
  caption: string | null;
  altText: string | null;
  displayOrder: number;
  uploadedAt?: string;
}

export interface GalleryListResponse<T> {
  totalRecords: number;
  records: T[];
}

export interface GallerySectionRequest {
  title: string;
  description: string;
  displayOrder: number;
}

export interface GalleryImageUpdateRequest {
  caption: string | null;
  altText: string | null;
  displayOrder: number;
}

export interface PublicGallerySection {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  displayOrder: number;
  images: GalleryImage[];
}

@Injectable({
  providedIn: 'root'
})
export class Gallery {

  private http = inject(HttpClient);
  private auth = inject(Auth);

  private readonly apiUrl = `${environment.apiUrl}/gallery/sections`;
  private readonly publicApiUrl = `${environment.apiUrl}/public/gallery`;

  private getHeaders(): HttpHeaders {
    return new HttpHeaders({
      Authorization: `Bearer ${this.auth.getToken()}`
    });
  }

  // Get all gallery sections for CMS.
  getSections(): Observable<GalleryListResponse<GallerySection>> {
    return this.http.get<GalleryListResponse<GallerySection>>(
      this.apiUrl,
      { headers: this.getHeaders() }
    );
  }

  // Create a gallery section.
  createSection(request: GallerySectionRequest): Observable<any> {
    return this.http.post(
      this.apiUrl,
      request,
      { headers: this.getHeaders() }
    );
  }

  // Update a gallery section.
  updateSection(
    sectionId: string,
    request: GallerySectionRequest
  ): Observable<any> {
    return this.http.put(
      `${this.apiUrl}/${sectionId}`,
      request,
      { headers: this.getHeaders() }
    );
  }

  // Publish or unpublish a section.
  updatePublishStatus(
    sectionId: string,
    isPublished: boolean
  ): Observable<any> {
    return this.http.patch(
      `${this.apiUrl}/${sectionId}/publish`,
      { isPublished },
      { headers: this.getHeaders() }
    );
  }

  // Delete a section and its images.
  deleteSection(sectionId: string): Observable<any> {
    return this.http.delete(
      `${this.apiUrl}/${sectionId}`,
      { headers: this.getHeaders() }
    );
  }

  // Get images belonging to a section.
  getImages(
    sectionId: string
  ): Observable<GalleryListResponse<GalleryImage>> {
    return this.http.get<GalleryListResponse<GalleryImage>>(
      `${this.apiUrl}/${sectionId}/images`,
      { headers: this.getHeaders() }
    );
  }

  // Upload multiple images.
  uploadImages(
    sectionId: string,
    files: File[]
  ): Observable<any> {
    const formData = new FormData();

    files.forEach(file => {
      formData.append('files', file);
    });

    return this.http.post(
      `${this.apiUrl}/${sectionId}/images/upload`,
      formData,
      { headers: this.getHeaders() }
    );
  }

  // Update image caption, alt text and order.
  updateImage(
    sectionId: string,
    imageId: string,
    request: GalleryImageUpdateRequest
  ): Observable<any> {
    return this.http.put(
      `${this.apiUrl}/${sectionId}/images/${imageId}`,
      request,
      { headers: this.getHeaders() }
    );
  }

  // Delete an individual image.
  deleteImage(
    sectionId: string,
    imageId: string
  ): Observable<any> {
    return this.http.delete(
      `${this.apiUrl}/${sectionId}/images/${imageId}`,
      { headers: this.getHeaders() }
    );
  }

  // Get published gallery for public website.
  getPublicGallery(): Observable<GalleryListResponse<PublicGallerySection>> {
    return this.http.get<GalleryListResponse<PublicGallerySection>>(
      this.publicApiUrl
    );
  }
}
