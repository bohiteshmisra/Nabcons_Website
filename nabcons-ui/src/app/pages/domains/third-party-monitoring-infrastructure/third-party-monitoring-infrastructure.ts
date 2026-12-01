
import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
@Component({
  selector: 'app-third-party-monitoring-infrastructure',
  standalone: true,
  imports: [TranslatePipe, RouterModule],
  templateUrl: './third-party-monitoring-infrastructure.html',
  styleUrl: './third-party-monitoring-infrastructure.scss'
})
export class ThirdPartyMonitoringInfrastructure {

  readonly services = [
    'Project Management Consultancy (PMC) services',
    'Detailed Project Report (DPR) services',
    'Impact assessment of Infrastructure',
    'Quality Audits of infrastructural projects',
    'Feasibility reports of infrastructural projects',
    'Technical support for timely execution of projects',
    'Physical and Financial Monitoring'
  ];

}
