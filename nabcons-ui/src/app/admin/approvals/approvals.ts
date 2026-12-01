
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import {
  Content as ContentService,
  PendingApprovalItem
} from '../../core/services/content';

@Component({
  selector: 'app-approvals',
  standalone: true,
  imports: [CommonModule, DatePipe],
  templateUrl: './approvals.html',
  styleUrl: './approvals.scss'
})
export class Approvals implements OnInit {

  private contentService = inject(ContentService);
  private cdr = inject(ChangeDetectorRef);

  pendingItems: PendingApprovalItem[] = [];

  isLoading = false;
  errorMessage = '';

  ngOnInit(): void {
    this.loadPendingApprovals();
  }

  loadPendingApprovals(): void {

    this.isLoading = true;
    this.errorMessage = '';

    this.contentService.getPendingApproval().subscribe({

      next: (response) => {
        this.pendingItems = response.records || [];
        this.isLoading = false;
        this.cdr.detectChanges();
      },

      error: (error) => {
        this.isLoading = false;
        this.errorMessage =
          error?.error?.message ||
          'Unable to load pending approvals.';

        this.cdr.detectChanges();
      }

    });
  }
reviewingContentId: string | null = null;

reviewContent(
  item: PendingApprovalItem,
  decision: 'Approve' | 'Reject'
): void {

  let comment = '';

  if (decision === 'Reject') {

    comment = prompt(
      'Please enter the reason for rejection:'
    ) || '';

    if (!comment.trim()) {
      alert('A rejection comment is required.');
      return;
    }
  } else {

    const confirmed = confirm(
      `Are you sure you want to approve and publish "${item.title}"?`
    );

    if (!confirmed) {
      return;
    }
  }

  this.reviewingContentId = item.contentId;

  this.contentService.reviewContent(
    item.contentId,
    decision,
    comment
  ).subscribe({

    next: (response) => {

      this.reviewingContentId = null;

      alert(response.message);

      this.loadPendingApprovals();
    },

    error: (error) => {

      this.reviewingContentId = null;

      alert(
        error?.error?.message ||
        'Unable to process the review.'
      );
    }

  });
}
}
