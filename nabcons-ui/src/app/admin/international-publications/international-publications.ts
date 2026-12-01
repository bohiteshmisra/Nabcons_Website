import { CommonModule } from '@angular/common';
import {
  Component,
  OnInit,
  ChangeDetectorRef,
  inject
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  InternationalPublication,
  InternationalPublicationService
} from '../../core/services/international-publication';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-international-publications',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './international-publications.html',
  styleUrl: './international-publications.scss'
})
 
export class InternationalPublications implements OnInit {
  private cdr = inject(ChangeDetectorRef);

  getPdfUrl(pdfUrl: string): string {
    if (!pdfUrl) {
      return '';
    }

    const apiOrigin = new URL(environment.apiUrl, window.location.origin).origin;

    return `${apiOrigin}${pdfUrl}`;
  }


  publications: InternationalPublication[] = [];

  form = {
    title: '',
    description: '',
    publicationDate: '',
    publisher: '',
    displayOrder: 0
  };

  selectedFile: File | null = null;
  editingId: string | null = null;

  loading = false;
  saving = false;
  errorMessage = '';
  successMessage = '';

  constructor(
    private publicationService: InternationalPublicationService
  ) {}

  ngOnInit(): void {
    this.loadPublications();
  }

 
loadPublications(): void {
  this.loading = true;
  this.errorMessage = '';

  this.publicationService.getAllPublications().subscribe({
    next: (response) => {
      this.publications = response.records ?? [];
      this.loading = false;

      this.cdr.detectChanges();
    },
    error: (error) => {
      console.error('Error loading international publications:', error);

      this.errorMessage = 'Unable to load international publications.';
      this.loading = false;

      this.cdr.detectChanges();
    }
  });
}


  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;

    if (input.files && input.files.length > 0) {
      const file = input.files[0];

      if (!file.name.toLowerCase().endsWith('.pdf')) {
        this.errorMessage = 'Please select a PDF file.';
        this.selectedFile = null;
        input.value = '';
        return;
      }

      this.selectedFile = file;
      this.errorMessage = '';
    }
  }

  savePublication(): void {
    this.errorMessage = '';
    this.successMessage = '';

    if (!this.form.title.trim()) {
      this.errorMessage = 'Please enter the publication title.';
      return;
    }

    if (!this.editingId && !this.selectedFile) {
      this.errorMessage = 'Please select a PDF file.';
      return;
    }

    this.saving = true;

    if (this.editingId) {
      const request = {
        title: this.form.title.trim(),
        description: this.form.description.trim(),
        publicationDate: this.form.publicationDate || null,
        publisher: this.form.publisher.trim(),
        displayOrder: Number(this.form.displayOrder) || 0
      };

      this.publicationService
        .updatePublication(this.editingId, request)
        .subscribe({
          next: () => {
            this.successMessage = 'Publication updated successfully.';
            this.saving = false;
            this.resetForm();
            this.loadPublications();
          },
          error: (error) => {
            console.error('Error updating publication:', error);
            this.errorMessage = 'Unable to update publication.';
            this.saving = false;
          }
        });

      return;
    }

    this.publicationService
      .uploadPublication({
        title: this.form.title.trim(),
        description: this.form.description.trim(),
        publicationDate: this.form.publicationDate,
        publisher: this.form.publisher.trim(),
        displayOrder: Number(this.form.displayOrder) || 0,
        pdfFile: this.selectedFile!
      })
      .subscribe({
        next: () => {
          this.successMessage = 'Publication uploaded successfully.';
          this.saving = false;
          this.resetForm();
          this.loadPublications();
        },
        error: (error) => {
          console.error('Error uploading publication:', error);
          this.errorMessage = 'Unable to upload publication.';
          this.saving = false;
        }
      });
  }

  editPublication(publication: InternationalPublication): void {
    this.editingId = publication.id;

    this.form = {
      title: publication.title ?? '',
      description: publication.description ?? '',
      publicationDate: publication.publicationDate
        ? publication.publicationDate.substring(0, 10)
        : '',
      publisher: publication.publisher ?? '',
      displayOrder: publication.displayOrder ?? 0
    };

    this.selectedFile = null;
    this.errorMessage = '';
    this.successMessage = '';
  }

  togglePublish(publication: InternationalPublication): void {
    const newStatus = !publication.isPublished;

    this.publicationService
      .publishPublication(publication.id, newStatus)
      .subscribe({
        next: () => {
          this.successMessage = newStatus
            ? 'Publication published successfully.'
            : 'Publication unpublished successfully.';

          this.loadPublications();
        },
        error: (error) => {
          console.error('Error changing publication status:', error);
          this.errorMessage = 'Unable to change publication status.';
        }
      });
  }

  deletePublication(publication: InternationalPublication): void {
    const confirmed = confirm(
      `Are you sure you want to delete "${publication.title}"?`
    );

    if (!confirmed) {
      return;
    }

    this.publicationService
      .deletePublication(publication.id)
      .subscribe({
        next: () => {
          this.successMessage = 'Publication deleted successfully.';
          this.loadPublications();
        },
        error: (error) => {
          console.error('Error deleting publication:', error);
          this.errorMessage = 'Unable to delete publication.';
        }
      });
  }

  resetForm(): void {
    this.form = {
      title: '',
      description: '',
      publicationDate: '',
      publisher: '',
      displayOrder: 0
    };

    this.selectedFile = null;
    this.editingId = null;
    this.errorMessage = '';
  }
}
