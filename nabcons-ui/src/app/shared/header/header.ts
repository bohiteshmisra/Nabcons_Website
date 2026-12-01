import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { Language, LanguageService } from '../../core/i18n/language.service';
interface AnnualReportMenuRecord {
  id: string;
  title: string;
  reportYear: string;
  pdfUrl: string;
  displayOrder: number;
}

interface AnnualReportsMenuResponse {
  success: boolean;
  total: number;
  data: AnnualReportMenuRecord[];
}

interface NavigationItem {
  label: string;
  link: string;
  href?: string;
  children: NavigationItem[];
}

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [TranslatePipe, CommonModule, FormsModule, RouterModule],
  templateUrl: './header.html',
  styleUrl: './header.scss'
})
export class Header implements OnInit {
  constructor(private http: HttpClient) {}

  private readonly languageService = inject(LanguageService);

  /** Bound to the English / हिन्दी selector. */
  get selectedLanguage(): Language {
    return this.languageService.language();
  }

  set selectedLanguage(language: Language) {
    this.languageService.setLanguage(language);
  }

  mobileMenuOpen = false;
  openDropdown: string | null = null;
  openSubDropdown: string | null = null;

  ngOnInit(): void {
    this.loadAnnualReportsMenu();
  }

  private loadAnnualReportsMenu(): void {
    this.http.get<AnnualReportsMenuResponse>(
      `${environment.apiUrl}/public/annual-reports`
    ).subscribe({
      next: response => {
        const reports: NavigationItem[] = (response.data ?? [])
          .sort((a, b) => a.displayOrder - b.displayOrder)
          .map(report => ({
  label: report.reportYear || report.title,
  link: '',
  href: this.getReportPdfUrl(report.pdfUrl),
  children: []
}));
        const events = this.navigation.find(item => item.label === 'EVENTS');
        const annualReport = events?.children.find(
          child => child.label === 'Annual Report'
        );

        if (annualReport) {
          annualReport.children = reports;
        }
      },
      error: error => {
        console.error('Unable to load published Annual Reports menu:', error);
      }
    });
  }

  private getReportPdfUrl(path: string): string {
    if (path.startsWith('http://') || path.startsWith('https://')) {
      return path;
    }
    return `${environment.apiBaseUrl}${path.startsWith('/') ? path : '/' + path}`;
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen = !this.mobileMenuOpen;
    if (!this.mobileMenuOpen) {
      this.openDropdown = null;
      this.openSubDropdown = null;
    }
  }

  toggleDropdown(label: string, event: Event): void {
    event.stopPropagation();
    this.openDropdown = this.openDropdown === label ? null : label;
  }

  toggleSubDropdown(label: string, event: Event): void {
  event.preventDefault();
  event.stopPropagation();

  this.openSubDropdown =
    this.openSubDropdown === label ? null : label;

}

  closeMobileMenu(): void {
    this.mobileMenuOpen = false;
    this.openDropdown = null;
    this.openSubDropdown = null;
  }

  onLanguageChange(): void {
    // The selector's two-way binding already applied the language.
    this.closeMobileMenu();
  }

  navigation: NavigationItem[] = [
    {
      label: 'HOME',
      link: '/',
      children: []
    },
    {
      label: 'ABOUT US',
      link: '/about/overview',
      children: [
        { label: 'About Us', link: '/about/overview', children: [] },
        { label: 'Management', link: '/about/management', children: [] },
        { label: 'Who We Are', link: '/about/who-we-are', children: [] },
        { label: 'Annual Return (MGT-7)', link: '/about/annual-return-mgt7', children: [] },
        { label: 'Contact Us', link: '/about/contact-us', children: [] }
      ]
    },
    {
      label: 'DOMAINS',
      link: '/domains/agri-livestock-fisheries',
      children: [
        { label: 'Agri, Livestock and Fisheries Solutions', link: '/domains/agri-livestock-fisheries', children: [] },
        { label: 'Food Processing and Storage', link: '/domains/food-processing-storage', children: [] },
        { label: 'Third Party Monitoring and Infrastructure', link: '/domains/third-party-monitoring-infrastructure', children: [] },
        { label: 'Banking & Finance', link: '/domains/banking-finance', children: [] },
        { label: 'Socio-Economic Studies', link: '/domains/socio-economic-studies', children: [] },
        { label: 'Global Business Solutions', link: '/domains/global-business-solutions', children: [] },
        { label: 'Livelihood and Skill Development', link: '/domains/livelihood-skill-development', children: [] }
      ]
    },
    {
      label: 'EVENTS',
      link: '/#news',
      children: [
        { label: 'Events', link: '/#events', children: [] },
        { label: 'Image Gallery', link: '/events/image-gallery', children: [] },
        {
          label: 'Annual Report',
          link: '/#annual-report',
          children: []
        },
        { label: 'International Publication', link: '/events/international-publication', children: [] }
      ]
    },
    {
      label: 'CAREERS',
      link: '/#careers',
      children: []
    }
  ];
}
