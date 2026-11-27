import { Component } from '@angular/core';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
@Component({
  imports: [TranslatePipe, ],
  selector: 'app-overview',
  styleUrl: './overview.scss',
  templateUrl: './overview.html',
})
export class Overview {}
