import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { TaskboardApi } from '../core/taskboard-api.service';
import { User } from '../core/models';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <section>
      <div class="page-heading">
        <div>
          <span class="badge">ADMINISTRATION</span>
          <h1>People</h1>
          <p class="subtitle">Invite teammates and manage account verification.</p>
        </div>
      </div>
      <div class="detail-layout">
        <article class="panel form-panel" style="width:auto; margin:0">
          <h2>Invite a teammate</h2>
          <p class="subtitle" style="margin-bottom:20px">They’ll receive a verification link and create their password.</p>
          @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }
          @if (notice()) { <p class="notice" role="status">{{ notice() }}</p> }
          <form class="form-stack" [formGroup]="form" (ngSubmit)="invite()">
            <div class="field">
              <label for="name">Name</label>
              <input id="name" formControlName="name" autocomplete="name" maxlength="80">
              @if (form.controls.name.touched && form.controls.name.invalid) { <span class="field-error">Enter a name.</span> }
            </div>
            <div class="field">
              <label for="email">Email address</label>
              <input id="email" type="email" formControlName="email" autocomplete="email">
              @if (form.controls.email.touched && form.controls.email.invalid) { <span class="field-error">Enter a valid email.</span> }
            </div>
            <button class="button" type="submit" [disabled]="form.invalid || busy()">Send invitation</button>
          </form>
        </article>
        <article class="panel" style="padding:22px">
          <h2>Team members <span class="count-pill">{{ users().length }}</span></h2>
          @if (loading()) { <p class="loading">Loading people…</p> }
          @else {
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Member</th><th>Role</th><th>Verification</th><th></th></tr></thead>
                <tbody>
                  @for (person of users(); track person.id) {
                    <tr>
                      <td><strong>{{ person.name }}</strong><br><span class="subtitle">{{ person.email }}</span></td>
                      <td>{{ person.role }}</td>
                      <td><span class="badge" [class.badge-low]="person.verified">{{ person.verified ? 'Verified' : 'Pending' }}</span></td>
                      <td>
                        @if (!person.verified && person.role === 'user') {
                          <button class="link-button" type="button" (click)="resend(person)">Resend link</button>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </article>
      </div>
    </section>
  `,
})
export class UsersPage {
  private readonly api = inject(TaskboardApi);
  private readonly destroyRef = inject(DestroyRef);
  readonly users = signal<User[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(80)] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email, Validators.maxLength(254)] }),
  });

  constructor() {
    this.loadUsers();
  }

  invite(): void {
    if (this.form.invalid) return;
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
    this.api.createUser(this.form.getRawValue()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ user, message }) => {
        this.users.update((current) => [...current, user].sort((a, b) => a.name.localeCompare(b.name)));
        this.notice.set(message);
        this.form.reset();
        this.busy.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.error.set(error.error?.message || 'Could not invite this user.');
        this.busy.set(false);
      },
    });
  }

  resend(person: User): void {
    this.error.set('');
    this.notice.set('');
    this.api.resendVerification(person.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ message }) => this.notice.set(message),
      error: (error: HttpErrorResponse) => this.error.set(error.error?.message || 'Could not resend the invitation.'),
    });
  }

  private loadUsers(): void {
    this.api.listUsers().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ users }) => { this.users.set(users); this.loading.set(false); },
      error: (error: HttpErrorResponse) => {
        this.error.set(error.error?.message || 'Could not load users.');
        this.loading.set(false);
      },
    });
  }
}
