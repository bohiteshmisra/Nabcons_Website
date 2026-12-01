
import { environment } from '../../environments/environment';
import { FormsModule } from '@angular/forms';
import { Header } from '../shared/header/header';

import {
  Component,
  AfterViewInit,
  OnDestroy,
  ChangeDetectorRef,
  OnInit
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { RouterModule } from '@angular/router';

// =====================================
// CMS NEWS
// =====================================

interface CmsNews {
  id: string;
  contentType: string;
  title: string;
  slug: string;
  summary: string;
  featuredImage?: string;
  publishedAt?: string;
}

interface CmsNewsResponse {
  totalRecords: number;
  records: CmsNews[];
}

interface CmsTenderCircular {
  id: string;
  contentType: string;
  title: string;
  summary: string;
  releaseDate?: string | null;
  expiryDate?: string | null;
  documentUrl?: string | null;
  publishedAt?: string | null;
}

interface CmsTenderCircularResponse {
  totalRecords: number;
  records: CmsTenderCircular[];
}

// =====================================
// CMS CLIENTS
// =====================================

interface CmsClient {
  id: string;
  contentType: string;
  title: string;
  slug: string;
  body: string;
  featuredImage: string | null;
  displayOrder: number;
  isActive: boolean;
}

interface CmsClientResponse {
  totalRecords: number;
  records: CmsClient[];
}

// =====================================
// CMS TESTIMONIALS
// =====================================

interface CmsTestimonial {
  id: string;
  contentType: string;
  title: string;
  slug: string;
  summary: string;
  featuredImage: string | null;
  displayOrder: number;
  isActive: boolean;
}

interface CmsTestimonialResponse {
  totalRecords: number;
  records: CmsTestimonial[];
}

// =====================================
// CMS ANNUAL REPORTS
// =====================================

interface CmsAnnualReport {
  id: string;
  title: string;
  reportYear: string;
  pdfUrl: string;
  pdfFileName: string;
  displayOrder: number;
}

interface CmsAnnualReportResponse {
  success: boolean;
  total: number;
  data: CmsAnnualReport[];
}

// =====================================
// HOME COMPONENT
// =====================================

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    Header
  ],
  templateUrl: './home.html',
  styleUrl: './home.scss'
})
export class Home implements OnInit, AfterViewInit, OnDestroy {

  currentYear = new Date().getFullYear();

  isCsrBookOpen = false;

  // =====================================
  // CHAIRMAN AND MD MESSAGE SLIDER
  // =====================================

  activeLeadershipSlide = 0;

  nextLeadershipSlide(): void {
    this.activeLeadershipSlide =
      (this.activeLeadershipSlide + 1) % 2;
  }

  previousLeadershipSlide(): void {
    this.activeLeadershipSlide =
      (this.activeLeadershipSlide - 1 + 2) % 2;
  }

  // =====================================
  // API CONFIGURATION
  // =====================================

  private readonly apiUrl = environment.apiUrl;

  // =====================================
  // CMS TESTIMONIALS
  // =====================================

  testimonials: {
    image: string;
    alt: string;
  }[] = [];

  testimonialLoop: {
    image: string;
    alt: string;
  }[] = [];

  testimonialsLoading = false;
  testimonialsError = false;

  selectedLanguage = 'en';

  onLanguageChange(): void {
    console.log('Selected language:', this.selectedLanguage);
  }

  loadPublishedTestimonials(): void {
    this.testimonialsLoading = true;
    this.testimonialsError = false;

    this.http.get<CmsTestimonialResponse>(
      `${this.apiUrl}/public/content/Testimonial`
    ).subscribe({
      next: (response) => {

        this.testimonials = (response.records || [])
          .filter(item =>
            item.isActive && !!item.featuredImage
          )
          .sort((a, b) =>
            a.displayOrder - b.displayOrder
          )
          .map(item => ({
            image: this.getMediaUrl(item.featuredImage!),
            alt: item.title
          }));

        // Duplicate records for continuous moving belt
        this.testimonialLoop = [
          ...this.testimonials,
          ...this.testimonials
        ];

        this.testimonialsLoading = false;
        this.cdr.detectChanges();

        console.log(
          'Published testimonials:',
          this.testimonials
        );
      },

      error: (error) => {
        console.error(
          'Unable to load CMS testimonials:',
          error
        );

        this.testimonialsError = true;
        this.testimonialsLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  // =====================================
  // CMS NEWS
  // =====================================

  newsItems: CmsNews[] = [];

  newsLoading = false;
  newsError = false;
  activeUpdatesTab: 'Tender' | 'Circular' = 'Tender';

tenderItems: CmsTenderCircular[] = [];
circularItems: CmsTenderCircular[] = [];

updatesLoading = true;
updatesError = false;

get activeTenderCircularItems(): CmsTenderCircular[] {
  return this.activeUpdatesTab === 'Tender'
    ? this.tenderItems
    : this.circularItems;
}

  // =====================================
  // CMS ANNUAL REPORTS
  // =====================================

  annualReports: CmsAnnualReport[] = [];

  annualReportsLoading = false;
  annualReportsError = false;

  // =====================================
  // CONSTRUCTOR
  // =====================================

  constructor(
    private http: HttpClient,
    private cdr: ChangeDetectorRef
  ) { }

  // =====================================
  // INITIALIZATION
  // =====================================

  ngOnInit(): void {
    this.loadPublishedNews();
    this.loadPublishedTendersAndCirculars();
    this.loadPublishedClients();
    this.loadPublishedTestimonials();
    this.loadPublishedAnnualReports();
  }

  // =====================================
  // LOAD PUBLISHED NEWS
  // =====================================

  loadPublishedNews(): void {

    this.newsLoading = true;
    this.newsError = false;

    this.http.get<CmsNewsResponse>(
      `${this.apiUrl}/public/content/News`
    ).subscribe({

      next: (response) => {
        this.newsItems = response.records || [];
        this.newsLoading = false;

        console.log(
          'Published CMS News:',
          this.newsItems
        );
      },

      error: (error) => {
        console.error(
          'Unable to load CMS News:',
          error
        );

        this.newsError = true;
        this.newsLoading = false;
      }

    });
  }

  // =====================================
  // LOAD PUBLISHED ANNUAL REPORTS
  // =====================================

  loadPublishedAnnualReports(): void {

    this.annualReportsLoading = true;
    this.annualReportsError = false;

    this.http.get<CmsAnnualReportResponse>(
      `${this.apiUrl}/public/annual-reports`
    ).subscribe({

      next: (response) => {

        this.annualReports = (response.data || [])
          .sort((a, b) =>
            a.displayOrder - b.displayOrder
          )
          .map(report => ({
            ...report,
            pdfUrl: this.getMediaUrl(report.pdfUrl)
          }));

        this.annualReportsLoading = false;
        this.cdr.detectChanges();

        console.log(
          'Published Annual Reports:',
          this.annualReports
        );
      },

      error: (error) => {

        console.error(
          'Unable to load published Annual Reports:',
          error
        );

        this.annualReportsError = true;
        this.annualReportsLoading = false;
        this.cdr.detectChanges();
      }

    });
  }

  // =====================================
  // NAVIGATION
  // =====================================

  navigation = [
    {
      label: 'HOME',
      link: '#',
      children: []
    },
    {
      label: 'ABOUT US',
      link: '#about',
      children: [
        { label: 'About Us', link: '#about' },
        { label: 'Management', link: '#management' },
        { label: 'Who We Are', link: '#who-we-are' },
        { label: 'Annual Return (MGT-7)', link: '#annual-return' },
        { label: 'Contact Us', link: '#contact' }
      ]
    },
    {
      label: 'DOMAINS',
      link: '#services',
      children: [
        {
          label: 'Agri, Livestock and Fisheries Solutions',
          link: '#agriculture'
        },
        {
          label: 'Food Processing and Storage',
          link: '#food-processing'
        },
        {
          label: 'Third Party Monitoring and Infrastructure',
          link: '#infrastructure'
        },
        {
          label: 'Banking & Finance',
          link: '#banking'
        },
        {
          label: 'Socio-Economic Studies',
          link: '#socio-economic'
        },
        {
          label: 'Global Business Solutions',
          link: '#global-business'
        },
        {
          label: 'Climate Solutions',
          link: '#climate'
        },
        {
          label: 'Livelihood and Skill Development',
          link: '#livelihood'
        }
      ]
    },
    {
      label: 'EVENTS',
      link: '#news',
      children: [
        { label: 'Events', link: '#events' },
        { label: 'Image Gallery', link: '#gallery' },
        { label: 'Annual Report', link: '#annual-report' },
        { label: 'Internal Publication', link: '#publications' }
      ]
    },
    {
      label: 'CAREERS',
      link: '#careers',
      children: []
    }
  ];

  // =====================================
  // CMS CLIENTELE
  // =====================================

  clientele: {
    name: string;
    logo: string;
    website: string;
  }[] = [];

  clienteleLoop: {
    name: string;
    logo: string;
    website: string;
  }[] = [];

  clientsLoading = false;
  clientsError = false;

  loadPublishedClients(): void {

    this.clientsLoading = true;
    this.clientsError = false;

    console.log('Loading published Clients...');

    this.http.get<CmsClientResponse>(
      `${this.apiUrl}/public/content/Client`
    ).subscribe({

      next: (response) => {

        console.log('Client API response:', response);

        this.clientele = (response.records || [])
          .filter(client =>
            client.isActive && !!client.featuredImage
          )
          .sort((a, b) =>
            a.displayOrder - b.displayOrder
          )
          .map(client => ({
            name: client.title,
            logo: this.getMediaUrl(client.featuredImage!),
            website: client.body || ''
          }));

        this.clienteleLoop = [
          ...this.clientele,
          ...this.clientele
        ];

        this.clientsLoading = false;

        console.log(
          'Client logos loaded:',
          this.clientele
        );

        console.log(
          'Loading state:',
          this.clientsLoading
        );

        console.log(
          'Client count:',
          this.clientele.length
        );

        this.cdr.detectChanges();

        this.clientele.forEach(client => {

          const img = new Image();

          img.onload = () =>
            console.log(
              'Client logo loaded successfully:',
              client.logo
            );

          img.onerror = () =>
            console.error(
              'Client logo failed to load:',
              client.logo
            );

          img.src = client.logo;
        });
      },

      error: (error) => {

        console.error(
          'Unable to load CMS Clients:',
          error
        );

        this.clientsError = true;
        this.clientsLoading = false;
        this.cdr.detectChanges();
      }

    });
  }

  // =====================================
  // MEDIA URL HELPER
  // =====================================

  private getMediaUrl(path: string): string {

    if (
      path.startsWith('http://') ||
      path.startsWith('https://')
    ) {
      return path;
    }

    return `${environment.apiBaseUrl}${path}`;
  }

  // =====================================
  // INDIA MAP SCRIPT
  // =====================================

  private mapScript?: HTMLScriptElement;

  ngAfterViewInit(): void {

    // HERO VIDEO
    const video =
      document.querySelector<HTMLVideoElement>(
        '.hero-video'
      );

    if (video) {
      video.muted = true;
      video.defaultMuted = true;

      video.play().catch(error => {
        console.warn(
          'Hero video autoplay was blocked:',
          error
        );
      });
    }

    // INDIA MAP
    this.mapScript = document.createElement('script');

    this.mapScript.src = '/js/india-map.js';

    this.mapScript.async = false;

    document.body.appendChild(this.mapScript);
  }

  // =====================================
  // COMPONENT CLEANUP
  // =====================================

  ngOnDestroy(): void {

    if (this.mapScript) {
      this.mapScript.remove();
    }

    document
      .querySelectorAll('.state-project-tooltip')
      .forEach(element => element.remove());
  }
loadPublishedTendersAndCirculars(): void {
  this.updatesLoading = true;
  this.updatesError = false;

  let completed = 0;

  const finish = () => {
    completed++;

    if (completed === 2) {
      this.updatesLoading = false;
      this.cdr.detectChanges();
    }
  };

  (['Tender', 'Circular'] as const).forEach(type => {
    this.http.get<CmsTenderCircularResponse>(
      `${this.apiUrl}/public/content/${type}`
    ).subscribe({
      next: response => {
        if (type === 'Tender') {
          this.tenderItems = response.records || [];
        } else {
          this.circularItems = response.records || [];
        }

        finish();
      },
      error: error => {
        console.error(
          `Unable to load ${type} records:`,
          error
        );

        this.updatesError = true;
        finish();
      }
    });
  });
}

selectUpdatesTab(tab: 'Tender' | 'Circular'): void {
  this.activeUpdatesTab = tab;
}

getTenderCircularDocumentUrl(
  path: string | null | undefined
): string {
  return path ? this.getMediaUrl(path) : '';
}
}
