import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="auth-page">
      <div class="panel auth-card">
        <span class="badge">ACCOUNT SETUP</span>
        <h1>Verify your email</h1>
        @if (success()) {
          <p class="notice">Your email is verified and your password is set. You can now sign in.</p>
          <a class="button" routerLink="/login">Go to sign in</a>
        } @else if (!token) {
          <p class="alert">This verification link is missing its token. Ask your administrator to send another.</p>
        } @else {
          <p class="subtitle">Choose a password to activate your account.</p>
          @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }
          <form class="form-stack" [formGroup]="form" (ngSubmit)="submit()">
            <div class="field">
              <label for="password">Password</label>
              <input id="password" type="password" formControlName="password" autocomplete="new-password">
              <span class="subtitle">Use at least 10 characters.</span>
              @if (form.controls.password.touched && form.controls.password.invalid) {
                <span class="field-error">
                  @if (form.controls.password.hasError('required')) { Enter a password. }
                  @else { Password must be at least 10 characters long. }
                </span>
              }
            </div>
            <div class="field">
              <label for="confirm">Confirm password</label>
              <input id="confirm" type="password" formControlName="confirm" autocomplete="new-password">
              @if (form.controls.confirm.touched && form.controls.confirm.value !== form.controls.password.value) {
                <span class="field-error">Passwords do not match.</span>
              }
            </div>
            <button class="button" type="submit" [disabled]="form.invalid || passwordsMismatch() || busy()">Verify email and set password</button>
          </form>
        }
      </div>
    </section>
  `,
})
export class VerifyEmailPage {
  private readonly auth = inject(AuthService);
  readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token') || '';
  readonly success = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly form = new FormGroup({
    password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(10)] }),
    confirm: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  passwordsMismatch(): boolean {
    const { password, confirm } = this.form.getRawValue();
    return confirm.length > 0 && password !== confirm;
  }

  async submit(): Promise<void> {
    if (this.form.invalid || this.form.controls.password.value !== this.form.controls.confirm.value) {
      this.form.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.verifyEmail(this.token, this.form.controls.password.value);
      this.success.set(true);
    } catch (error) {
      this.error.set(error instanceof HttpErrorResponse
        ? error.error?.message || 'Could not verify this link.'
        : 'An unexpected error occurred.');
    } finally {
      this.busy.set(false);
    }
  }
}
