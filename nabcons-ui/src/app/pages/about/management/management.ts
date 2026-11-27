
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
interface ManagementProfile {
  name: string;
  designation: string;
  image: string;
  bio: string[];
}

@Component({
  selector: 'app-management',
  standalone: true,
  imports: [TranslatePipe, CommonModule],
  templateUrl: './management.html',
  styleUrl: './management.scss'
})
export class Management {

  selectedProfile: ManagementProfile | null = null;

  profiles: ManagementProfile[] = [
    {
      name: 'Dr. Shaji Krishnan V',
      designation: 'Chairman, NABARD',
      image: '/images/management/Dr-Shaji-Krishnan-V.jpg',
      bio: [
        'Dr. Shaji Krishnan V assumed charge as Chairman of NABARD on 7th December 2022.',
        'Before joining NABARD, he worked in Canara Bank in various capacities for 26 years.',
        'He is a post graduate in agriculture and holds a PGDM in Public Policy from IIM Ahmedabad.'
      ]
    },
    {
      name: 'Dr. Ajay K Sood',
      designation: 'Deputy Managing Director, NABARD',
      image: '/images/management/Dr-Ajay-K-Sood.png',
      bio: [
        'Dr. Ajay K Sood is listed as Deputy Managing Director, NABARD in the supplied Management reference.'
      ]
    },
    {
      name: 'Shri Pushphas Pandey',
      designation: 'Managing Director, NABCONS',
      image: '/images/management/Shri-Pushphas-Pandey.jpeg',
      bio: [
        'Shri Pushphas Pandey brings over 33 years of wide-ranging experience in NABARD.',
        'His experience spans rural finance, infrastructure financing, institutional development, supervision, capacity building, policy formulation and digitisation.',
        'He holds a B.Tech. degree in Agricultural Engineering and a Master’s degree in Financial Management.'
      ]
    },
    {
      name: 'Dr. K. Inkarsal',
      designation: 'Chief General Manager, NABARD',
      image: '/images/management/k-inkarsal.png',
      bio: [
        'Dr. K. Inkarsal has over 28 years of experience in agricultural and rural development, rural banking and agricultural financing.'
      ]
    },
    {
      name: 'Dr. B. R. Premi',
      designation: 'Chief General Manager, NABARD',
      image: '/images/management/Dr-B-R-Premi.jpeg',
      bio: [
        'Dr. B. R. Premi has over 30 years of experience in rural development, agri-business and food processing.',
        'His expertise includes project management and post-harvest technology. He holds a Ph.D. in Horticulture.'
      ]
    },
    {
      name: 'Dr. Ajit Kumar',
      designation: 'IAS Retd., Founder Vice Chancellor, NIFTEM',
      image: '/images/management/Dr-Ajit-Kumar.jpg',
      bio: [
        'Dr. Ajit Kumar is a retired IAS officer, Founder Vice Chancellor of NIFTEM and Founder Chairman of Earth Care Foundation.'
      ]
    },
    {
      name: 'Dr. Kalpanaa Sankar',
      designation: 'Managing Director and CEO; Co-founder and Chairperson',
      image: '/images/management/Dr-Kalpanaa-Sankar.jpg',
      bio: [
        'Dr. Kalpanaa Sankar is a nuclear physicist and has held leadership roles in microfinance and consulting organisations.'
      ]
    },
    {
      name: 'Dr. Rajeev Ranjan, IAS (Retd.)',
      designation: 'Ex-Secretary, GoI and Ex-Chief Secretary, Government of Tamil Nadu',
      image: '/images/management/Dr-Rajeev-Ranjan.jpg',
      bio: [
        'Dr. Rajeev Ranjan is a former Secretary to the Government of India and former Chief Secretary of the Government of Tamil Nadu.'
      ]
    },
    {
      name: 'Shri Hemant Kumar Tamta',
      designation: 'Former Executive Director, Bank of Maharashtra; Chairman-METCO',
      image: '/images/management/hemant-tamta.png',
      bio: [
        'Shri Hemant Kumar Tamta is listed as Former Executive Director, Bank of Maharashtra and Chairman-METCO.'
      ]
    },
    {
      name: 'Shri Ashok Kumar Gopalapillai, IAS (Retd.)',
      designation: 'Ex-Special Secretary and Director General, NMCG',
      image: '/images/management/ashok-kumar.png',
      bio: [
        'Shri Ashok Kumar Gopalapillai is listed as former Special Secretary and Director General of NMCG.'
      ]
    },
    {
      name: 'Ms. Parthasarathy Gayathri',
      designation: 'Management Board Member',
      image: '/images/management/gayathri-parthasarathy.png',
      bio: [
        'Ms. Parthasarathy Gayathri has over 38 years of leadership experience in banking, financial services and technology transformation.',
        'She has held senior leadership roles at PwC, KPMG, IBM, Accenture and Capco.'
      ]
    }
  ];

  openProfile(profile: ManagementProfile): void {
    this.selectedProfile = profile;
    document.body.style.overflow = 'hidden';
  }

  closeProfile(): void {
    this.selectedProfile = null;
    document.body.style.overflow = '';
  }
}
