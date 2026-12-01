
import {
  Component,
  OnInit,
  inject,
  ChangeDetectorRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import {
  AnnualReport,
  AnnualReportService
} from '../../core/services/annual-report';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-annual-reports',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './annual-reports.html',
  styleUrl: './annual-reports.scss'
})
export class AnnualReports implements OnInit {

  private annualReportService = inject(AnnualReportService);
  private cdr = inject(ChangeDetectorRef);

  private readonly fileBaseUrl =
    new URL(environment.apiUrl, window.location.origin).origin;

  getPdfUrl(pdfUrl: string): string {
    if (!pdfUrl) {
      return '';
    }

    return pdfUrl.startsWith('http')
      ? pdfUrl
      : `${this.fileBaseUrl}${pdfUrl}`;
  }

  reports: AnnualReport[] = [];  loading = false;
  saving = false;

  errorMessage = '';
  successMessage = '';

  selectedFile: File | null = null;

  editingReportId: string | null = null;

  form = {
    title: '',
    reportYear: '',
    displayOrder: 1
  };

get canSubmitReport(): boolean {
  const titleValid = this.form.title.trim().length > 0;
  const yearValid = this.form.reportYear.trim().length > 0;

  // During editing, a new PDF is optional.
  // During upload, a PDF is required.
  const fileValid =
    this.editingReportId !== null || this.selectedFile !== null;

  return titleValid && yearValid && fileValid && !this.saving;
}

  ngOnInit(): void {
    this.loadReports();
  }

  loadReports(): void {
    this.loading = true;
    this.errorMessage = '';

    this.annualReportService.getAllReports().subscribe({
      next: (response: any) => {
  this.reports = Array.isArray(response)
    ? response
    : response?.data ?? response?.records ?? [];

  this.loading = false;
  this.cdr.detectChanges();
},
      error: (error) => {
        console.error('Annual reports loading failed:', error);

        this.errorMessage =
          error?.error?.message ??
          'Unable to load annual reports. Please try again.';

        this.loading = false;
this.cdr.detectChanges();
      }
    });
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;

    this.selectedFile =
      input.files && input.files.length > 0
        ? input.files[0]
        : null;
  }

  saveReport(): void {
    this.errorMessage = '';
    this.successMessage = '';

    if (!this.form.title.trim()) {
      this.errorMessage = 'Please enter the report title.';
      return;
    }

    if (!this.form.reportYear.trim()) {
      this.errorMessage = 'Please enter the report year.';
      return;
    }

    this.saving = true;

    if (this.editingReportId) {
      this.annualReportService.updateReport(
        this.editingReportId,
        {
          title: this.form.title.trim(),
          reportYear: this.form.reportYear.trim(),
          displayOrder: Number(this.form.displayOrder)
        }
      ).subscribe({
        next: () => {
          this.successMessage = 'Annual report updated successfully.';
          this.resetForm();
          this.loadReports();
        },
        error: (error) => {
          console.error('Annual report update failed:', error);

          this.errorMessage =
            error?.error?.message ??
            'Unable to update annual report.';

          this.saving = false;
        }
      });

      return;
    }

    if (!this.selectedFile) {
      this.errorMessage = 'Please select a PDF file.';
      this.saving = false;
      return;
    }

    this.annualReportService.uploadReport({
      title: this.form.title.trim(),
      reportYear: this.form.reportYear.trim(),
      displayOrder: Number(this.form.displayOrder),
      pdfFile: this.selectedFile
    }).subscribe({
      next: () => {
        this.successMessage = 'Annual report uploaded successfully.';
        this.resetForm();
        this.loadReports();
      },
      error: (error) => {
        console.error('Annual report upload failed:', error);

        this.errorMessage =
          error?.error?.message ??
          'Unable to upload annual report.';

        this.saving = false;
      }
    });
  }

  editReport(report: AnnualReport): void {
    this.editingReportId = report.id;

    this.form = {
      title: report.title,
      reportYear: report.reportYear,
      displayOrder: report.displayOrder
    };

    this.selectedFile = null;

    this.errorMessage = '';
    this.successMessage = '';
  }

  togglePublish(report: AnnualReport): void {
    const newStatus = !report.isPublished;

    this.annualReportService.publishReport(
      report.id,
      newStatus
    ).subscribe({
      next: () => {
        this.successMessage = newStatus
          ? 'Annual report published successfully.'
          : 'Annual report unpublished successfully.';

        this.loadReports();
      },
      error: (error) => {
        console.error('Annual report publish failed:', error);

        this.errorMessage =
          error?.error?.message ??
          'Unable to change publication status.';
      }
    });
  }

  deleteReport(report: AnnualReport): void {
    const confirmed = confirm(
      `Are you sure you want to delete "${report.title}"?`
    );

    if (!confirmed) {
      return;
    }

    this.annualReportService.deleteReport(report.id).subscribe({
      next: () => {
        this.successMessage = 'Annual report deleted successfully.';
        this.loadReports();
      },
      error: (error) => {
        console.error('Annual report deletion failed:', error);

        this.errorMessage =
          error?.error?.message ??
          'Unable to delete annual report.';
      }
    });
  }

  resetForm(): void {
    this.form = {
      title: '',
      reportYear: '',
      displayOrder: 1
    };

    this.selectedFile = null;
    this.editingReportId = null;
    this.saving = false;
  }
}
