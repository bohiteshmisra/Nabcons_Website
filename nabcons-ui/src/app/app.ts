
import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { Header } from './shared/header/header';
import { FooterComponent } from './shared/footer/footer';
import { AnalyticsTrackerService } from './core/analytics/analytics-tracker.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
  CommonModule,
  RouterOutlet,
  Header ,
  FooterComponent
],
  template: `
  <app-header></app-header>

  <router-outlet></router-outlet>

  <app-footer></app-footer>
`
})
export class App {
  constructor() {
    // NABCONS' own website analytics (page views, time on page).
    inject(AnalyticsTrackerService).start();
  }
}
