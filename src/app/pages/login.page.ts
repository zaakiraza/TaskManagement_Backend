import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AuthService } from '../core/auth.service';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <section class="auth-page">
      <div class="panel auth-card">
        <span class="badge">WELCOME BACK</span>
        <h1>Sign in to Kanboard</h1>
        <p class="subtitle">Pick up where your team left off.</p>
        @if (serverUnavailable()) {
          <p class="alert" role="alert">Could not reach the server. Check that the backend is running and try again.</p>
        }
        @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }
        <form class="form-stack" [formGroup]="form" (ngSubmit)="submit()">
          <div class="field">
            <label for="email">Email address</label>
            <input id="email" type="email" formControlName="email" autocomplete="email" placeholder="you@company.com">
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <span class="field-error">Enter a valid email address.</span>
            }
          </div>
          <div class="field">
            <label for="password">Password</label>
            <input id="password" type="password" formControlName="password" autocomplete="current-password" placeholder="Your password">
          </div>
          <button class="button" type="submit" [disabled]="form.invalid || busy()">Sign in</button>
        </form>
        <p class="auth-foot">Accounts are created by your Kanboard administrator. Verify your email before signing in.</p>
      </div>
    </section>
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly serverUnavailable = signal(this.route.snapshot.queryParamMap.get('error') === 'server-unavailable');
  readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.login(this.form.controls.email.value, this.form.controls.password.value);
    } catch (error) {
      this.error.set(error instanceof HttpErrorResponse
        ? error.error?.message || 'Could not sign in. Try again.'
        : 'An unexpected error occurred.');
    } finally {
      this.busy.set(false);
    }
  }
}
