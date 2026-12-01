import { environment } from '../../../environments/environment';
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Auth } from './auth';


export interface ContentRequest {
  contentType: string;
  title: string;
  slug: string;
  summary: string;
  body: string;
  featuredImage?: string;
  state?: string;
  releaseDate?: string | null;
  expiryDate?: string | null;
  documentUrl?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}
export interface ContentDetail {
  id: string;
  contentType: string;
  title: string;
  slug: string;
  summary: string;
  body: string;
  featuredImage: string | null;
  state: string | null;
  releaseDate?: string | null;
  expiryDate?: string | null;
  documentUrl?: string | null;
  status: string;
  displayOrder: number;
  isActive: boolean;
}

export interface ContentCreateResponse {
  message: string;
  contentId: string;
  revisionId: string;
  status: string;
  version: number;
}

export interface ContentListItem {
  id: string;
  contentType: string;
  title: string;
  slug: string;
  summary: string;
  state: string | null;
  status: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string | null;
  displayOrder: number;
  isActive: boolean;
}

export interface ContentListResponse {
  totalRecords: number;
  records: ContentListItem[];
}

export interface PendingApprovalItem {
  contentId: string;
  revisionId: string;
  contentType: string;
  title: string;
  slug: string;
  summary: string;
  body: string;
  featuredImage: string | null;
  version: number;
  submittedBy: string;
  submittedByName: string;
  submittedAt: string;
  submissionComment: string | null;
  currentContentStatus: string;
displayOrder: number;
isActive: boolean;
}

export interface PendingApprovalResponse {
  totalPending: number;
  records: PendingApprovalItem[];
}

export interface PendingPublishItem {
  contentId: string;
  revisionId: string;
  contentType: string;
  title: string;
  version: number;
  reviewedByName?: string;
  reviewedAt?: string;
  currentContentStatus?: string;
}

export interface PendingPublishResponse {
  totalPending: number;
  records: PendingPublishItem[];
}

@Injectable({
  providedIn: 'root'
})
export class Content {

  private http = inject(HttpClient);
  private auth = inject(Auth);

  private readonly apiUrl = `${environment.apiUrl}/content`;

  createContent(request: ContentRequest): Observable<ContentCreateResponse> {

    const token = this.auth.getToken();

    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`
    });

    return this.http.post<ContentCreateResponse>(
      this.apiUrl,
      request,
      { headers }
    );
  }
getContentById(contentId: string): Observable<ContentDetail> {

  const token = this.auth.getToken();

  const headers = new HttpHeaders({
    Authorization: `Bearer ${token}`
  });

  return this.http.get<ContentDetail>(
    `${this.apiUrl}/${contentId}`,
    { headers }
  );
}

  // New PUT method — ADD HERE
  updateContent(
    contentId: string,
    request: ContentRequest
  ): Observable<ContentCreateResponse> {

    const token = this.auth.getToken();

    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`
    });

    return this.http.put<ContentCreateResponse>(
      `${this.apiUrl}/${contentId}`,
      request,
      { headers }
    );
  }

  // Keep all your remaining existing methods below

submitForApproval(
  contentId: string,
  comment: string = ''
): Observable<any> {

  const token = this.auth.getToken();

  const headers = new HttpHeaders({
    Authorization: `Bearer ${token}`
  });

  return this.http.post(
    `${this.apiUrl}/${contentId}/submit`,
    { comment },
    { headers }
  );
}

  getAllContent(): Observable<ContentListResponse> {

  const token = this.auth.getToken();

  const headers = new HttpHeaders({
    Authorization: `Bearer ${token}`
  });

  return this.http.get<ContentListResponse>(
    this.apiUrl,
    { headers }
  );
}

deleteContent(contentId: string): Observable<any> {

  const token = this.auth.getToken();

  const headers = new HttpHeaders({
    Authorization: `Bearer ${token}`
  });

  return this.http.delete(
    `${this.apiUrl}/${contentId}`,
    { headers }
  );
}

getPendingApproval(): Observable<PendingApprovalResponse> {

  const token = this.auth.getToken();

  const headers = new HttpHeaders({
    Authorization: `Bearer ${token}`
  });

  return this.http.get<PendingApprovalResponse>(
    `${this.apiUrl}/pending-approval`,
    { headers }
  );
}
reviewContent(
  contentId: string,
  decision: 'Approve' | 'Reject',
  comment: string
): Observable<any> {

  const token = this.auth.getToken();

  const headers = new HttpHeaders({
    Authorization: `Bearer ${token}`
  });

  return this.http.post(
    `${this.apiUrl}/${contentId}/review`,
    {
      decision,
      comment
    },
    { headers }
  );
}

getPendingPublish(): Observable<PendingPublishResponse> {
  const token = this.auth.getToken();
  const headers = new HttpHeaders({
    Authorization: `Bearer ${token}`
  });

  return this.http.get<PendingPublishResponse>(
    `${this.apiUrl}/pending-publish`,
    { headers }
  );
}

publishContent(contentId: string): Observable<any> {
  const token = this.auth.getToken();
  const headers = new HttpHeaders({
    Authorization: `Bearer ${token}`
  });

  return this.http.post(
    `${this.apiUrl}/${contentId}/publish`,
    {},
    { headers }
  );
}

uploadImage(file: File): Observable<any> {

  const token = this.auth.getToken();

  const headers = new HttpHeaders({
    Authorization: `Bearer ${token}`
  });

  const formData = new FormData();
  formData.append('file', file);

  return this.http.post(
    `${environment.apiUrl}/media/upload`,
    formData,
    { headers }
  );
}
uploadPdf(file: File): Observable<any> {
  const token = this.auth.getToken();

  const headers = new HttpHeaders({
    Authorization: `Bearer ${token}`
  });

  const formData = new FormData();
  formData.append('file', file);

  return this.http.post(
    `${environment.apiUrl}/media/upload-pdf`,
    formData,
    { headers }
  );
}
}