
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { Header } from './shared/header/header';
import { FooterComponent } from './shared/footer/footer';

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
}
