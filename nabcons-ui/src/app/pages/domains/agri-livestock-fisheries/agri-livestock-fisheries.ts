import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
@Component({
  selector: 'app-agri-livestock-fisheries',
  standalone: true,
  imports: [TranslatePipe, RouterModule],
  templateUrl: './agri-livestock-fisheries.html',
  styleUrl: './agri-livestock-fisheries.scss'
})
export class AgriLivestockFisheries {

  readonly services = [
    'Baseline, Midline & End-term Survey',
    'Feasibility Studies, Appraisals & DPR Preparations',
    'Monitoring and Evaluation of Schemes',
    'Sectoral Plans',
    'Value Chain Studies',
    'Market Research of Agriculture Commodities',
    'Implementation of AgriTech Stack',
    'Digitization of Dairy Sector',
    'Setting-up of PMU & Resource Support Unit',
    'Farm Mechanization'
  ];

}