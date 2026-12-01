import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../core/services/auth';
import { ChangeDetectorRef } from '@angular/core';
import {
  DashboardService,
  DashboardStats
} from '../../core/services/dashboard.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="admin-layout">

      <aside class="sidebar">
        <div class="brand">
          <div class="brand-logo">N</div>
          <div>
            <h2>NABCONS</h2>
            <small>CMS Administration</small>
          </div>
        </div>

        <nav>
          <a class="nav-link active" routerLink="/admin">
            <span>▦</span> Dashboard
          </a>
          <a class="nav-link" routerLink="/admin/content">
            <span>▤</span> Manage Content
          </a>

 
          <a class="nav-link" routerLink="/admin/gallery">
            <span>▧</span> Image Gallery
          </a>

          <a class="nav-link" routerLink="/admin/annual-reports">
            <span>▤</span> Annual Reports
          </a>

          <a class="nav-link" routerLink="/admin/international-publications">
            <span>▤</span> International Publications
          </a>

          <a class="nav-link" routerLink="/admin/approvals">
            <span>✓</span> Approval Centre
          </a>
          <a class="nav-link" routerLink="/admin/media">
            <span>▧</span> Media Library
          </a>
          <a class="nav-link" routerLink="/admin/users">
            <span>♙</span> User Management
          </a>
          <a class="nav-link" routerLink="/admin/audit">
            <span>◷</span> Audit History
          </a>
        </nav>

        <div class="sidebar-bottom">
          <a class="nav-link" routerLink="/">
            <span>↗</span> View Website
          </a>
          <button class="logout-button" (click)="logout()">
            <span>⇥</span> Logout
          </button>
        </div>
      </aside>

      <main class="main-content">

        <header class="topbar">
          <div>
            <h1>Dashboard</h1>
            <p>Welcome to NABCONS Content Management System</p>
          </div>
          <div class="admin-profile">
  <div class="profile-avatar">
    {{ userName.charAt(0).toUpperCase() }}
  </div>
  <div>
    <strong>{{ userName }}</strong>
    <small>{{ displayRole }}</small>
  </div>
</div>
        </header>

        <section class="welcome-section">
          <div>
            <h2>Welcome to NABCONS CMS</h2>
            <p>Manage your website content, projects, tenders and news from one place.</p>
          </div>
          <span class="welcome-icon">▦</span>
        </section>

        <section class="stats-grid">
          <div class="stat-card">
            <div class="stat-icon blue">▤</div>
            <div>
              <p>Total Content</p>
              <h2>{{ stats.totalContent }}</h2>
              <small>All website content</small>
            </div>
          </div>

          <div class="stat-card">
            <div class="stat-icon orange">◷</div>
            <div>
              <p>Pending Approval</p>
              <h2>{{ stats.pendingApproval }}</h2>
              <small>Awaiting review</small>
            </div>
          </div>

          <div class="stat-card">
            <div class="stat-icon green">✓</div>
            <div>
              <p>Published Content</p>
              <h2>{{ stats.publishedContent }}</h2>
              <small>Visible on website</small>
            </div>
          </div>

          <div class="stat-card">
            <div class="stat-icon purple">♙</div>
            <div>
              <p>CMS Users</p>
              <h2>{{ stats.cmsUsers }}</h2>
              <small>Registered users</small>
            </div>
          </div>
        </section>

        <section class="content-grid">

          <div class="panel">
            <div class="panel-header">
              <h3>Content Management</h3>
              <span>Website sections</span>
            </div>

            <div class="management-grid">
              <a routerLink="/admin/content">
                <span>▤</span>
                <strong>Pages</strong>
                <small>Manage website pages</small>
              </a>

              <a routerLink="/admin/content">
                <span>▣</span>
                <strong>Projects</strong>
                <small>Manage project details</small>
              </a>

              <a routerLink="/admin/content">
                <span>▧</span>
                <strong>News</strong>
                <small>Publish latest updates</small>
              </a>

              <a routerLink="/admin/content">
                <span>▥</span>
                <strong>Tenders</strong>
                <small>Manage tender notices</small>
              </a>

              <a routerLink="/admin/content">
                <span>♙</span>
                <strong>Careers</strong>
                <small>Manage job opportunities</small>
              </a>
              <a routerLink="/admin/annual-reports">
  <span>▤</span>
  <strong>Annual Reports</strong>
  <small>Upload and publish annual reports</small>
</a>

<a routerLink="/admin/international-publications">
  <span>▤</span>
  <strong>International Publications</strong>
  <small>Manage and publish publications</small>
</a>

              <a routerLink="/admin/media">
                <span>▨</span>
                <strong>Media Library</strong>
                <small>Manage images and files</small>
              </a>
            </div>
          </div>

          <div class="panel quick-panel">
            <div class="panel-header">
              <h3>Quick Actions</h3>
            </div>

            <a routerLink="/admin/content" class="action-link">
              <span>＋</span>
              <div>
                <strong>Create New Content</strong>
                <small>Add a page, project or news item</small>
              </div>
            </a>

            <a routerLink="/admin/approvals" class="action-link">
              <span>✓</span>
              <div>
                <strong>Review Submissions</strong>
                <small>Approve or reject content</small>
              </div>
            </a>

            <a routerLink="/admin/users" class="action-link">
              <span>♙</span>
              <div>
                <strong>Manage CMS Users</strong>
                <small>Manage user access and roles</small>
              </div>
            </a>

            <a routerLink="/admin/audit" class="action-link">
              <span>◷</span>
              <div>
                <strong>View Audit History</strong>
                <small>Track CMS activities</small>
              </div>
            </a>
          </div>

        </section>

        <footer class="dashboard-footer">
          NABCONS Content Management System
          <span>© {{ currentYear }} NABCONS</span>
        </footer>

      </main>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      min-height: 100vh;
      font-family: Arial, sans-serif;
      color: #1e293b;
    }

    * {
      box-sizing: border-box;
    }

    .admin-layout {
      display: flex;
      min-height: 100vh;
      background: #f4f6fa;
    }

    .sidebar {
      width: 255px;
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
      background: #123d68;
      color: white;
      padding: 24px 16px;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 0 8px 30px;
      border-bottom: 1px solid rgba(255,255,255,.15);
    }

    .brand-logo {
      width: 42px;
      height: 42px;
      display: grid;
      place-items: center;
      background: white;
      color: #123d68;
      border-radius: 9px;
      font-size: 24px;
      font-weight: bold;
    }

    .brand h2 {
      margin: 0 0 4px;
      font-size: 19px;
      letter-spacing: 1px;
    }

    .brand small {
      color: #cbd5e1;
      font-size: 11px;
    }

    nav {
      margin-top: 28px;
    }

    .nav-link {
      display: flex;
      align-items: center;
      gap: 13px;
      padding: 13px 14px;
      margin-bottom: 7px;
      border-radius: 7px;
      color: #e2e8f0;
      text-decoration: none;
      font-size: 14px;
      transition: background .2s;
    }

    .nav-link span {
      width: 20px;
      text-align: center;
      font-size: 18px;
    }

    .nav-link:hover,
    .nav-link.active {
      background: rgba(255,255,255,.16);
      color: white;
    }

    .sidebar-bottom {
      margin-top: auto;
      border-top: 1px solid rgba(255,255,255,.15);
      padding-top: 18px;
    }

    .logout-button {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 13px;
      padding: 13px 14px;
      border: 0;
      border-radius: 7px;
      background: transparent;
      color: #e2e8f0;
      text-align: left;
      font-size: 14px;
      cursor: pointer;
    }

    .logout-button:hover {
      background: rgba(255,255,255,.16);
    }

    .main-content {
      flex: 1;
      min-width: 0;
      padding: 28px 34px;
    }

    .topbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 20px;
      margin-bottom: 25px;
    }

    .topbar h1 {
      margin: 0 0 7px;
      font-size: 26px;
    }

    .topbar p {
      margin: 0;
      color: #64748b;
      font-size: 13px;
    }

    .admin-profile {
      display: flex;
      align-items: center;
      gap: 11px;
    }

    .profile-avatar {
      width: 40px;
      height: 40px;
      display: grid;
      place-items: center;
      border-radius: 50%;
      background: #dbeafe;
      color: #123d68;
      font-weight: bold;
    }

    .admin-profile strong,
    .admin-profile small {
      display: block;
    }

    .admin-profile strong {
      font-size: 13px;
    }

    .admin-profile small {
      margin-top: 4px;
      color: #64748b;
      font-size: 11px;
    }

    .welcome-section {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 25px 28px;
      border-radius: 11px;
      background: #e7eff8;
      margin-bottom: 25px;
    }

    .welcome-section h2 {
      margin: 0 0 8px;
      color: #123d68;
      font-size: 21px;
    }

    .welcome-section p {
      margin: 0;
      color: #475569;
      font-size: 13px;
    }

    .welcome-icon {
      font-size: 40px;
      color: #123d68;
    }

    .stats-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 18px;
      margin-bottom: 25px;
    }

    .stat-card {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 21px;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      background: white;
    }

    .stat-icon {
      width: 45px;
      height: 45px;
      display: grid;
      place-items: center;
      border-radius: 10px;
      font-size: 23px;
    }

    .blue { background: #dbeafe; color: #2563eb; }
    .orange { background: #ffedd5; color: #ea580c; }
    .green { background: #dcfce7; color: #16a34a; }
    .purple { background: #f3e8ff; color: #9333ea; }

    .stat-card p {
      margin: 0 0 7px;
      color: #64748b;
      font-size: 12px;
    }

    .stat-card h2 {
      margin: 0 0 5px;
      font-size: 24px;
    }

    .stat-card small {
      color: #94a3b8;
      font-size: 11px;
    }

    .content-grid {
      display: grid;
      grid-template-columns: 1.5fr 1fr;
      gap: 20px;
    }

    .panel {
      padding: 23px;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      background: white;
    }

    .panel-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 22px;
    }

    .panel-header h3 {
      margin: 0;
      font-size: 16px;
    }

    .panel-header span {
      color: #94a3b8;
      font-size: 11px;
    }

    .management-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
    }

    .management-grid a {
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-height: 120px;
      padding: 16px;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      color: #1e293b;
      text-decoration: none;
    }

    .management-grid a:hover {
      border-color: #123d68;
      background: #f8fafc;
    }

    .management-grid a > span {
      color: #123d68;
      font-size: 23px;
    }

    .management-grid strong {
      font-size: 13px;
    }

    .management-grid small {
      color: #94a3b8;
      font-size: 11px;
    }

    .action-link {
      display: flex;
      align-items: center;
      gap: 13px;
      padding: 15px 0;
      border-bottom: 1px solid #f1f5f9;
      color: #1e293b;
      text-decoration: none;
    }

    .action-link:last-child {
      border-bottom: none;
    }

    .action-link > span {
      width: 37px;
      height: 37px;
      display: grid;
      place-items: center;
      flex-shrink: 0;
      border-radius: 8px;
      background: #e7eff8;
      color: #123d68;
      font-size: 20px;
    }

    .action-link strong,
    .action-link small {
      display: block;
    }

    .action-link strong {
      font-size: 13px;
    }

    .action-link small {
      margin-top: 5px;
      color: #94a3b8;
      font-size: 11px;
    }

    .dashboard-footer {
      display: flex;
      justify-content: space-between;
      gap: 15px;
      margin-top: 30px;
      padding-top: 18px;
      border-top: 1px solid #e2e8f0;
      color: #94a3b8;
      font-size: 11px;
    }

    @media (max-width: 1100px) {
      .stats-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .content-grid {
        grid-template-columns: 1fr;
      }
    }

    @media (max-width: 700px) {
      .admin-layout {
        flex-direction: column;
      }

      .sidebar {
        width: 100%;
      }

      nav {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .main-content {
        padding: 22px 16px;
      }

      .topbar {
        align-items: flex-start;
        flex-direction: column;
      }

      .stats-grid {
        grid-template-columns: 1fr;
      }

      .management-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `]
})
export class Dashboard implements OnInit {
  currentYear = new Date().getFullYear();
  stats: DashboardStats = {
  totalContent: 0,
  pendingApproval: 0,
  publishedContent: 0,
  cmsUsers: 0
};

private dashboardService = inject(DashboardService);

ngOnInit(): void {
  this.loadDashboardStats();
}

private loadDashboardStats(): void {
  this.dashboardService.getStats().subscribe({
    next: (response) => {
      console.log('Dashboard API response:', response);

      this.stats = {
        totalContent: Number(response.totalContent),
        pendingApproval: Number(response.pendingApproval),
        publishedContent: Number(response.publishedContent),
        cmsUsers: Number(response.cmsUsers)
      };
this.cdr.markForCheck();
      console.log('Dashboard stats assigned:', this.stats);
    },
    error: (error) => {
      console.error('Failed to load dashboard statistics:', error);
    }
  });
}
  private authService = inject(Auth);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  userName = this.authService.getUserName() || 'CMS User';

  displayRole = this.formatRole(
    this.authService.getUserRole() || 'User'
  );

  private formatRole(role: string): string {
    switch (role.toLowerCase()) {
      case 'superadmin':
        return 'Super Admin';
      case 'editor':
        return 'Editor';
      case 'publisher':
        return 'Publisher';
      case 'viewer':
        return 'Viewer';
      default:
        return role;
    }
  }

  logout(): void {
    this.authService.logout();
    this.router.navigateByUrl('/admin/login');
  }
}
