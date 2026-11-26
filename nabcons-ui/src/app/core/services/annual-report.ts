
import { environment } from '../../../environments/environment';
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Auth } from './auth';

export interface AnnualReport {
  id: string;
  title: string;
  reportYear: string;
  pdfUrl: string;
  pdfFileName: string;
  displayOrder: number;
  isPublished: boolean;
  isDeleted?: boolean;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string | null;
}

export interface AnnualReportListResponse {
  success: boolean;
  total: number;
  data: AnnualReport[];
}

export interface AnnualReportUploadRequest {
  title: string;
  reportYear: string;
  displayOrder: number;
  pdfFile: File;
}

@Injectable({
  providedIn: 'root'
})
export class AnnualReportService {

  private http = inject(HttpClient);
  private auth = inject(Auth);

  private readonly apiUrl =
    `${environment.apiUrl}/annual-reports`;

  private readonly publicApiUrl =
    `${environment.apiUrl}/public/annual-reports`;

  private getAuthHeaders(): HttpHeaders {
    const token = this.auth.getToken();

    return new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
  }

  // Get all reports for CMS administration
  getAllReports(): Observable<AnnualReport[]> {
    return this.http.get<AnnualReport[]>(
      this.apiUrl,
      { headers: this.getAuthHeaders() }
    );
  }

  // Upload a new annual report PDF
  uploadReport(
    request: AnnualReportUploadRequest
  ): Observable<any> {

    const formData = new FormData();

    formData.append('Title', request.title);
    formData.append('ReportYear', request.reportYear);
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

  // Update report details
  updateReport(
    reportId: string,
    request: {
      title: string;
      reportYear: string;
      displayOrder: number;
    }
  ): Observable<any> {

    return this.http.put(
      `${this.apiUrl}/${reportId}`,
      request,
      { headers: this.getAuthHeaders() }
    );
  }

  // Publish or unpublish report
  publishReport(
    reportId: string,
    isPublished: boolean
  ): Observable<any> {

    return this.http.patch(
      `${this.apiUrl}/${reportId}/publish`,
      { isPublished },
      { headers: this.getAuthHeaders() }
    );
  }

  // Delete report
  deleteReport(reportId: string): Observable<any> {

    return this.http.delete(
      `${this.apiUrl}/${reportId}`,
      { headers: this.getAuthHeaders() }
    );
  }

  // Get published reports for the public website
  getPublishedReports(): Observable<AnnualReportListResponse> {

    return this.http.get<AnnualReportListResponse>(
      this.publicApiUrl
    );
  }
}
