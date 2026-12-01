import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TaskboardApi } from '../core/taskboard-api.service';
import { TaskPriority, User } from '../core/models';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section>
      <div class="page-heading">
        <div><a class="link-button" routerLink="/board">← Back to board</a>
          <h1 style="margin-top:12px">Create a task</h1>
          <p class="subtitle">Add the details and assign it to a verified teammate.</p>
        </div>
      </div>
      <article class="panel form-panel" style="margin:0">
        @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }
        @if (!loading() && people().length === 0) {
          <p class="alert">Invite a teammate and wait for email verification before assigning tasks.</p>
        }
        <form class="form-stack" [formGroup]="form" (ngSubmit)="create()">
          <div class="field">
            <label for="title">Task title</label>
            <input id="title" formControlName="title" maxlength="140" placeholder="e.g. Prepare the launch checklist">
            @if (form.controls.title.touched && form.controls.title.invalid) { <span class="field-error">A title is required (up to 140 characters).</span> }
          </div>
          <div class="field">
            <label for="description">Description</label>
            <textarea id="description" formControlName="description" maxlength="4000" placeholder="Add context, acceptance criteria, or helpful links…"></textarea>
          </div>
          <div class="field">
            <label for="assignee">Assign to</label>
            <select id="assignee" formControlName="assignedUserId">
              <option value="">Choose a verified teammate</option>
              @for (person of people(); track person.id) { <option [value]="person.id">{{ person.name }} · {{ person.email }}</option> }
            </select>
            @if (form.controls.assignedUserId.touched && form.controls.assignedUserId.invalid) { <span class="field-error">Choose a teammate.</span> }
          </div>
          <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:14px">
            <div class="field">
              <label for="priority">Priority</label>
              <select id="priority" formControlName="priority">
                <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
              </select>
            </div>
            <div class="field">
              <label for="dueDate">Due date</label>
              <input id="dueDate" type="date" formControlName="dueDate">
            </div>
          </div>
          <div class="inline-actions">
            <button class="button" type="submit" [disabled]="form.invalid || busy() || loading() || people().length === 0">Create task</button>
            <a class="button button-quiet" routerLink="/board">Cancel</a>
          </div>
        </form>
      </article>
    </section>
  `,
})
export class CreateTaskPage {
  private readonly api = inject(TaskboardApi);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly people = signal<User[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly form = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(140)] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(4000)] }),
    assignedUserId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    priority: new FormControl<TaskPriority>('medium', { nonNullable: true }),
    dueDate: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    this.api.listUsers().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ users }) => {
        this.people.set(users.filter((person) => person.role === 'user' && person.verified));
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.error.set(error.error?.message || 'Could not load teammates.');
        this.loading.set(false);
      },
    });
  }

  create(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    this.error.set('');
    const value = this.form.getRawValue();
    this.api.createTask({
      ...value,
      status: 'todo',
      assignedUserId: Number(value.assignedUserId),
      dueDate: value.dueDate || null,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ task }) => this.router.navigate(['/tasks', task.id]),
      error: (error: HttpErrorResponse) => {
        this.error.set(error.error?.message || 'Could not create this task.');
        this.busy.set(false);
      },
    });
  }
}
