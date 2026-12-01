
import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
@Component({
  selector: 'app-socio-economic-studies',
  standalone: true,
  imports: [TranslatePipe, RouterModule],
  templateUrl: './socio-economic-studies.html',
  styleUrl: './socio-economic-studies.scss'
})
export class SocioEconomicStudies {}
