import { Component } from '@angular/core';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
@Component({
  imports: [TranslatePipe, ],
  selector: 'app-annual-return',
  styleUrl: './annual-return.scss',
  templateUrl: './annual-return.html',
})
export class AnnualReturn {}
