import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
@Component({
  selector: 'app-food-processing-storage',
  standalone: true,
  imports: [TranslatePipe, RouterModule],
  templateUrl: './food-processing-storage.html',
  styleUrl: './food-processing-storage.scss'
})
export class FoodProcessingStorage {

  readonly services = [
    'Market Research and Product Placement Survey',
    'Feasibility/Scoping Studies in Food Processing Sector',
    'Preparation of Detailed Project Report',
    'Techno-economic Appraisal of Projects',
    'Project Management Consultancy',
    'Project Management Agency',
    'Transaction Advisory Services for PPP projects',
    'Monitoring, Evaluation and Impact Assessment of Projects/Schemes',
    'Turn around strategies/Rehabilitation of sick units',
    'Gap assessment studies in warehousing and cold storage sector',
    'Food Safety audits',
    'Impact assessment studies',
    'Training/workshops/seminars'
  ];

}