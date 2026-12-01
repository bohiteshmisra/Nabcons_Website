import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, RouterOutlet } from '@angular/router';
import { Header } from '../../shared/header/header';

import { TranslatePipe } from '../../core/i18n/translate.pipe';
@Component({
  selector: 'app-about',
  standalone: true,
  imports: [TranslatePipe, 
    CommonModule,
    RouterModule,
    RouterOutlet,
    Header
  ],
  templateUrl: './about.html',
  styleUrl: './about.scss'
})
export class About {
  menuItems = [
    { label: 'About Us', link: '/about/overview' },
    { label: 'Management', link: '/about/management' },
    { label: 'Who We Are', link: '/about/who-we-are' },
    { label: 'Annual Return (MGT-7)', link: '/about/annual-return-mgt7' },
    { label: 'Contact Us', link: '/about/contact-us' }
  ];

  pageTitles: { [key: string]: string } = {
    overview: 'About Us',
    management: 'Management',
    'who-we-are': 'Who We Are',
    'annual-return-mgt7': 'NABCONS MGT-7 FY 2025-26',
    'contact-us': 'Contact Us'
  };

  get currentPageTitle(): string {
    const page = window.location.pathname.split('/').pop() || 'overview';
    return this.pageTitles[page] || 'About Us';
  }

  get isContactPage(): boolean {
    return window.location.pathname.endsWith('/contact-us');
  }
}