import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
@Component({
  selector: 'app-global-business-solutions',
  standalone: true,
  imports: [TranslatePipe, CommonModule, RouterModule],
  templateUrl: './global-business-solutions.html',
  styleUrl: './global-business-solutions.scss'
})
export class GlobalBusinessSolutions {
  readonly services = [
    'Exposure Visits to Best Practices in India',
    'Conduct of Feasibility Studies',
    'Preparation of Detailed Project Report',
    'Project Implementation, Monitoring and Evaluation',
    'Capacity Building of Various Stakeholders',
    'Product Development for Improving Access to Financial Services',
    'Feasibility researches on natural resource management',
    'Climate Resilient Planning',
    'Climate Smart Agriculture',
    'Develop portfolio of best climate practices',
    'Space informatics and geospatial advisories',
    'Surveillance Regulations and Compliance'
  ];
}