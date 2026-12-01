
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Auth } from './auth';

export interface InternationalPublication {
  id: string;
  title: string;
  description: string;
  publicationDate: string | null;
  publisher: string;
  pdfUrl: string;
  pdfFileName: string;
  displayOrder: number;
  isPublished: boolean;
  isDeleted?: boolean;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string | null;
}

export interface InternationalPublicationListResponse {
  success: boolean;
  total: number;
  data: InternationalPublication[];
}

export interface InternationalPublicationUploadRequest {
  title: string;
  description: string;
  publicationDate: string;
  publisher: string;
  displayOrder: number;
  pdfFile: File;
}

@Injectable({
  providedIn: 'root'
})
export class InternationalPublicationService {

  private http = inject(HttpClient);
  private auth = inject(Auth);

  private readonly apiUrl =
    `${environment.apiUrl}/international-publications`;

  private readonly publicApiUrl =
    `${environment.apiUrl}/public/international-publications`;

  private getAuthHeaders(): HttpHeaders {
    const token = this.auth.getToken();

    return new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
  }

  // Get all publications for CMS administration
  getAllPublications(): Observable<any> {
    return this.http.get(
      this.apiUrl,
      { headers: this.getAuthHeaders() }
    );
  }

  // Upload a new international publication PDF
  uploadPublication(
    request: InternationalPublicationUploadRequest
  ): Observable<any> {

    const formData = new FormData();

    formData.append('Title', request.title);
    formData.append('Description', request.description);
    formData.append('PublicationDate', request.publicationDate);
    formData.append('Publisher', request.publisher);
    formData.append(
      'DisplayOrder',
      request.displayOrder.toString()
    );
    formData.append('PdfFile', request.pdfFile);

    return this.http.post(
      `${this.apiUrl}/upload`,
      formData,
      { headers: this.getAuthHeaders() }
    );
  }

  // Update publication details
  updatePublication(
    publicationId: string,
    request: {
      title: string;
      description: string;
      publicationDate: string | null;
      publisher: string;
      displayOrder: number;
    }
  ): Observable<any> {

    return this.http.put(
      `${this.apiUrl}/${publicationId}`,
      request,
      { headers: this.getAuthHeaders() }
    );
  }

  // Publish or unpublish publication
  publishPublication(
    publicationId: string,
    isPublished: boolean
  ): Observable<any> {

    return this.http.patch(
      `${this.apiUrl}/${publicationId}/publish`,
      { isPublished },
      { headers: this.getAuthHeaders() }
    );
  }

  // Delete publication
  deletePublication(publicationId: string): Observable<any> {

    return this.http.delete(
      `${this.apiUrl}/${publicationId}`,
      { headers: this.getAuthHeaders() }
    );
  }

  // Get published publications for the public website
  getPublishedPublications():
    Observable<InternationalPublicationListResponse> {

    return this.http.get<InternationalPublicationListResponse>(
      this.publicApiUrl
    );
  }
}
