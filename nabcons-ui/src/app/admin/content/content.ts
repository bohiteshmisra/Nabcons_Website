
import {
  Component,
  OnInit,
  inject,
  ChangeDetectorRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  Content as ContentService,
  ContentListItem,
  PendingPublishItem,
  PendingPublishResponse
} from '../../core/services/content';
import { Auth } from '../../core/services/auth';

@Component({
  selector: 'app-content',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './content.html',
  styleUrl: './content.scss'
})
export class Content implements OnInit {

  private contentService = inject(ContentService);
  private authService = inject(Auth);
  private cdr = inject(ChangeDetectorRef);

  readonly isSuperAdmin =
    (this.authService.getUserRole() || '').replace(/[\s_-]/g, '').toLowerCase()
      === 'superadmin';

  pendingPublishItems: PendingPublishItem[] = [];
  isLoadingPublishQueue = false;
  publishQueueError = '';
  publishingContentId: string | null = null;

  contentTypes = [
  'All',
  'Page',
  'Project',
  'News',
  'Tender',
  'Career',
  'Client',
  'Testimonial'
];

  selectedType = 'All';

  contents: ContentListItem[] = [];

  isLoading = false;
  errorMessage = '';

  submittingContentId: string | null = null;

  ngOnInit(): void {
    this.loadContents();

    if (this.isSuperAdmin) {
      this.loadPendingPublish();
console.log('User Role:', this.authService.getUserRole());
console.log('Is Super Admin:', this.isSuperAdmin);
    }
  }

  loadPendingPublish(): void {
    if (!this.isSuperAdmin) return;

    this.isLoadingPublishQueue = true;
    this.publishQueueError = '';

    this.contentService.getPendingPublish().subscribe({
      next: (response: PendingPublishResponse) => {
        this.pendingPublishItems = response.records || [];
        this.isLoadingPublishQueue = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        this.pendingPublishItems = [];
        this.isLoadingPublishQueue = false;
        this.publishQueueError =
          error?.error?.message ||
          'Unable to load approved content awaiting publication.';
        this.cdr.detectChanges();
      }
    });
  }

  publishContent(item: PendingPublishItem): void {
    if (!this.isSuperAdmin || this.publishingContentId) return;

    const confirmed = confirm(
      `Publish approved revision ${item.version} of "${item.title}" to the live website?`
    );
    if (!confirmed) return;

    this.publishingContentId = item.contentId;

    this.contentService.publishContent(item.contentId).subscribe({
      next: (response: any) => {
        this.publishingContentId = null;
        alert(response?.message || 'Content published successfully.');
        this.loadPendingPublish();
        this.loadContents();
      },
      error: (error) => {
        this.publishingContentId = null;
        alert(
          error?.error?.message ||
          'Unable to publish content. Please check your permissions.'
        );
      }
    });
  }

  loadContents(): void {

    this.isLoading = true;
    this.errorMessage = '';

    console.log('Loading content started');

    this.contentService.getAllContent().subscribe({

      next: (response) => {

        console.log('API response received:', response);

        this.contents = response.records || [];
        this.isLoading = false;
        this.cdr.detectChanges();

        console.log('Contents loaded:', this.contents.length);
      },

      error: (error) => {

        console.error('Content API error:', error);

        this.isLoading = false;
        this.cdr.detectChanges();

        this.errorMessage =
          error?.error?.message ||
          'Unable to load content. Please try again.';
      }

    });
  }

  get filteredContents(): ContentListItem[] {

    if (this.selectedType === 'All') {
      return this.contents;
    }

    return this.contents.filter(
      item => item.contentType === this.selectedType
    );
  }

  selectType(type: string): void {
    this.selectedType = type;
  }
submitForApproval(item: ContentListItem): void {

  if (item.status !== 'Draft') {
    return;
  }

  const confirmed = confirm(
    `Submit "${item.title}" for Publisher approval?`
  );

  if (!confirmed) {
    return;
  }

  this.submittingContentId = item.id;

  this.contentService.submitForApproval(item.id).subscribe({

    next: (response) => {
      this.submittingContentId = null;
      alert(response.message);
      this.loadContents();
    },

    error: (error) => {
      this.submittingContentId = null;

      alert(
        error?.error?.message ||
        'Unable to submit content for approval.'
      );
    }

  });
}
deleteContent(item: ContentListItem): void {

  const confirmed = confirm(
    `Are you sure you want to permanently delete "${item.title}"?\n\nThis will also delete its revision history from MongoDB.`
  );

  if (!confirmed) {
    return;
  }

  this.contentService.deleteContent(item.id).subscribe({

    next: (response) => {
      alert(response.message || 'Content deleted successfully.');
      this.loadContents();
    },

    error: (error) => {
      alert(
        error?.error?.message ||
        'Unable to delete content. Please check your permissions.'
      );
    }

  });
}
}
