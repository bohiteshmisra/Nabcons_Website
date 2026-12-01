
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Auth } from './auth';

export interface DashboardStats {
  totalContent: number;
  pendingApproval: number;
  publishedContent: number;
  cmsUsers: number;
}

@Injectable({
  providedIn: 'root'
})
export class DashboardService {
  private http = inject(HttpClient);
  private auth = inject(Auth);

  private readonly apiUrl =
    `${environment.apiUrl}/admin/dashboard/stats`;

  getStats(): Observable<DashboardStats> {
    const token = this.auth.getToken();

    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`
    });

    return this.http.get<DashboardStats>(
      this.apiUrl,
      { headers }
    );
  }
}
