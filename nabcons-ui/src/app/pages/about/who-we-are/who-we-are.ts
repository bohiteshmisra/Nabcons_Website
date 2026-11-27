import { Component } from '@angular/core';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
@Component({
  imports: [TranslatePipe, ],
  selector: 'app-who-we-are',
  styleUrl: './who-we-are.scss',
  templateUrl: './who-we-are.html',
})
export class WhoWeAre {}
