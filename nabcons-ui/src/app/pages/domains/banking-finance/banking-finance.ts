
import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
@Component({
  selector: 'app-banking-finance',
  standalone: true,
  imports: [TranslatePipe, RouterModule],
  templateUrl: './banking-finance.html',
  styleUrl: './banking-finance.scss'
})
export class BankingFinance {
  readonly services = [
    'Preparation of Banking Policies',
    'Information Technology and Information Audit System',
    'Preparation of RFP for Procurement of Services',
    'Preparation of Institutional Roadmap and Vision Document',
    'Preparation of Operational Manuals',
    'Project Appraisal',
    'Capacity Building & Awareness Creation'
  ];
}
