import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Auth } from '../../core/services/auth';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="login-page">
      <div class="login-card">

        <div class="brand">
          <div class="brand-logo">N</div>
          <h2>NABCONS</h2>
          <p>Content Management System</p>
        </div>

        <div class="login-heading">
          <h1>Admin Login</h1>
          <p>Sign in to manage website content</p>
        </div>

        <form (ngSubmit)="onLogin()">

          <div class="form-group">
            <label for="email">Email Address</label>
            <input
              id="email"
              type="email"
              name="email"
              [(ngModel)]="email"
              placeholder="Enter your email"
              required
            />
          </div>

          <div class="form-group">
            <label for="password">Password</label>
            <input
              id="password"
              type="password"
              name="password"
              [(ngModel)]="password"
              placeholder="Enter your password"
              required
            />
          </div>

          <p class="message" *ngIf="message">
            {{ message }}
          </p>

          <button type="submit" [disabled]="!email || !password || isLoading">
  {{ isLoading ? 'Signing In...' : 'Sign In' }}
</button>

        </form>

        <div class="login-footer">
          NABCONS Website Administration
        </div>

      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      min-height: 100vh;
      font-family: Arial, sans-serif;
    }

    .login-page {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: #f1f5f9;
    }

    .login-card {
      width: 100%;
      max-width: 420px;
      padding: 40px;
      background: #ffffff;
      border-radius: 14px;
      box-shadow: 0 12px 40px rgba(0, 0, 0, 0.08);
    }

    .brand {
      text-align: center;
      margin-bottom: 35px;
    }

    .brand-logo {
      width: 55px;
      height: 55px;
      margin: 0 auto 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #123d68;
      color: white;
      border-radius: 12px;
      font-size: 28px;
      font-weight: bold;
    }

    .brand h2 {
      margin: 0;
      color: #123d68;
      letter-spacing: 2px;
    }

    .brand p,
    .login-heading p {
      color: #64748b;
      font-size: 14px;
    }

    .login-heading {
      margin-bottom: 25px;
    }

    .login-heading h1 {
      margin-bottom: 6px;
      font-size: 25px;
      color: #1e293b;
    }

    .form-group {
      margin-bottom: 20px;
    }

    label {
      display: block;
      margin-bottom: 8px;
      color: #334155;
      font-size: 14px;
      font-weight: 600;
    }

    input {
      box-sizing: border-box;
      width: 100%;
      padding: 13px;
      border: 1px solid #cbd5e1;
      border-radius: 7px;
      outline: none;
      font-size: 14px;
    }

    input:focus {
      border-color: #123d68;
      box-shadow: 0 0 0 3px rgba(18, 61, 104, 0.1);
    }

    button {
      width: 100%;
      padding: 14px;
      border: none;
      border-radius: 7px;
      background: #123d68;
      color: white;
      font-size: 15px;
      font-weight: 600;
      cursor: pointer;
    }

    button:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .message {
      color: #b91c1c;
      font-size: 13px;
    }

    .login-footer {
      margin-top: 28px;
      text-align: center;
      color: #94a3b8;
      font-size: 12px;
    }

    @media (max-width: 480px) {
      .login-card {
        padding: 28px 22px;
      }
    }
  `]
})
export class Login {
  email = '';
  password = '';
  message = '';
  isLoading = false;

  private authService = inject(Auth);
  private router = inject(Router);

  onLogin(): void {
    if (!this.email || !this.password || this.isLoading) {
      return;
    }

    this.message = '';
    this.isLoading = true;

    this.authService.login({
      email: this.email.trim(),
      password: this.password
    }).subscribe({
      next: () => {
        this.isLoading = false;
        this.router.navigateByUrl('/admin');
      },
      error: (error) => {
        this.isLoading = false;
        this.message = error?.error?.message
          ?? 'Unable to sign in. Please check the API connection and try again.';
      }
    });
  }
}

