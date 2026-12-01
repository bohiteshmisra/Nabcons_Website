
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

import { TranslatePipe } from '../../core/i18n/translate.pipe';
@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [TranslatePipe, CommonModule, RouterModule],
  templateUrl: './footer.html',
  styleUrl: './footer.scss'
})
export class FooterComponent {
}
