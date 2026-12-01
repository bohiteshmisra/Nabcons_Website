
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
@Component({
  selector: 'app-livelihood-skill-development',
  standalone: true,
  imports: [TranslatePipe, CommonModule, RouterModule],
  templateUrl: './livelihood-skill-development.html',
  styleUrl: './livelihood-skill-development.scss'
})
export class LivelihoodSkillDevelopment {
  readonly services = [
    'Policy advocacy for Ministry of Rural Development',
    'Due-Diligence of Training Centres',
    'Training Centre Inspections',
    'Financial Audit',
    'Placement Verification',
    'Capacity Building',
    'Training Need Assessment',
    'Project Management Unit (PMU) Support of States in DDU-GKY'
  ];
}
