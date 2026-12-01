import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { TaskboardApi } from '../core/taskboard-api.service';
import { Comment, Task, TaskPriority, TaskStatus, User } from '../core/models';

@Component({
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink],
  template: `
    <section>
      <div class="page-heading">
        <div><a class="link-button" routerLink="/board">← Back to board</a>
          <h1 style="margin-top:12px">{{ task()?.title || 'Task details' }}</h1>
          <p class="subtitle">Task details and conversation</p>
        </div>
        @if (task() && auth.currentUser()?.role === 'admin') {
          <div class="inline-actions">
            @if (!editing()) {
              <button class="button button-quiet" type="button" [disabled]="peopleLoading()" (click)="beginEdit()">Edit task</button>
            }
            <button class="button button-danger" type="button" (click)="deleteTask()">Delete task</button>
          </div>
        }
      </div>
      @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }
      @if (loading()) { <div class="panel loading">Loading task…</div> }
      @else if (task(); as item) {
        <div class="detail-layout">
          @if (editing()) {
            <article class="panel detail-main">
              <h2>Edit task</h2>
              <form class="form-stack" [formGroup]="editForm" (ngSubmit)="saveEdit()">
                <div class="field"><label for="edit-title">Title</label><input id="edit-title" formControlName="title" maxlength="140"></div>
                <div class="field"><label for="edit-description">Description</label><textarea id="edit-description" formControlName="description" maxlength="4000"></textarea></div>
                <div class="field">
                  <label for="edit-assignee">Assigned to</label>
                  <select id="edit-assignee" formControlName="assignedUserId">
                    @for (person of people(); track person.id) { <option [value]="person.id">{{ person.name }} · {{ person.email }}</option> }
                  </select>
                </div>
                <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:14px">
                  <div class="field">
                    <label for="edit-priority">Priority</label>
                    <select id="edit-priority" formControlName="priority">
                      <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
                    </select>
                  </div>
                  <div class="field"><label for="edit-due-date">Due date</label><input id="edit-due-date" type="date" formControlName="dueDate"></div>
                </div>
                <div class="inline-actions">
                  <button class="button" type="submit" [disabled]="editForm.invalid || saving()">Save changes</button>
                  <button class="button button-quiet" type="button" (click)="editing.set(false)">Cancel</button>
                </div>
              </form>
            </article>
          } @else {
            <article class="panel detail-main">
              <span class="badge" [class.badge-high]="item.priority === 'high'" [class.badge-medium]="item.priority === 'medium'" [class.badge-low]="item.priority === 'low'">{{ item.priority }} priority</span>
              <h2 style="margin-top:16px">Description</h2>
              <p class="detail-description">{{ item.description || 'No description provided.' }}</p>
              <div class="detail-property"><span>Status</span>
                <select class="filter-control" [value]="item.status" (change)="changeStatus($event)">
                  <option value="todo">To do</option><option value="in_progress">In progress</option><option value="done">Done</option>
                </select>
              </div>
              <div class="detail-property"><span>Assigned to</span><span>{{ item.assignedUser.name }} · {{ item.assignedUser.email }}</span></div>
              <div class="detail-property"><span>Due date</span><span>{{ item.dueDate ? (item.dueDate | date:'longDate':'UTC') : 'No due date' }}</span></div>
              <div class="detail-property"><span>Created</span><span>{{ item.createdAt | date:'medium':'UTC' }}</span></div>
            </article>
          }

          <aside class="panel comments-panel">
            <h2>Conversation <span class="count-pill">{{ comments().length }}</span></h2>
            <p class="subtitle">Keep task updates and questions together.</p>
            @if (comments().length === 0) { <div class="empty-state">No comments yet. Start the conversation.</div> }
            <div class="comment-list" aria-live="polite">
              @for (comment of comments(); track comment.id) {
                <article class="comment">
                  <div class="comment-head"><strong>{{ comment.author.name }}</strong>
                    <span>{{ comment.createdAt | date:'short':'UTC' }}</span>
                  </div>
                  <p class="comment-body">{{ comment.body }}</p>
                  @if (canDelete(comment)) {
                    <button class="link-button" type="button" (click)="deleteComment(comment)">Remove</button>
                  }
                </article>
              }
            </div>
            <form class="form-stack" [formGroup]="commentForm" (ngSubmit)="addComment()">
              <div class="field">
                <label for="comment">Add a comment</label>
                <textarea id="comment" formControlName="body" maxlength="2000" placeholder="Write an update…"></textarea>
              </div>
              <button class="button" type="submit" [disabled]="commentForm.invalid || commentBusy()">Post comment</button>
            </form>
          </aside>
        </div>
      }
    </section>
  `,
})
export class TaskDetailPage {
  private readonly api = inject(TaskboardApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly auth = inject(AuthService);
  readonly task = signal<Task | null>(null);
  readonly comments = signal<Comment[]>([]);
  readonly people = signal<User[]>([]);
  readonly loading = signal(true);
  readonly commentBusy = signal(false);
  readonly peopleLoading = signal(false);
  readonly saving = signal(false);
  readonly editing = signal(false);
  readonly error = signal('');
  readonly editForm = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(140)] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(4000)] }),
    assignedUserId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    priority: new FormControl<TaskPriority>('medium', { nonNullable: true }),
    dueDate: new FormControl('', { nonNullable: true }),
  });
  readonly commentForm = new FormGroup({
    body: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(2000)] }),
  });
  private readonly taskId = Number(this.route.snapshot.paramMap.get('taskId'));

  constructor() {
    if (this.auth.currentUser()?.role === 'admin') this.loadPeople();
    this.api.getTask(this.taskId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ task }) => { this.task.set(task); this.loading.set(false); this.loadComments(); },
      error: (error: HttpErrorResponse) => {
        if (error.status === 403 || error.status === 404) {
          void this.router.navigateByUrl('/board');
          return;
        }
        this.error.set(error.error?.message || 'Could not load this task.');
        this.loading.set(false);
      },
    });
  }

  canDelete(comment: Comment): boolean {
    const user = this.auth.currentUser();
    return !!user && (user.role === 'admin' || user.id === comment.author.id);
  }

  beginEdit(): void {
    const task = this.task();
    if (!task) return;
    this.editForm.setValue({
      title: task.title,
      description: task.description,
      assignedUserId: String(task.assignedUser.id),
      priority: task.priority,
      dueDate: task.dueDate || '',
    });
    this.editing.set(true);
  }

  saveEdit(): void {
    if (this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const value = this.editForm.getRawValue();
    this.api.updateTask(this.taskId, {
      ...value,
      assignedUserId: Number(value.assignedUserId),
      dueDate: value.dueDate || null,
    }).subscribe({
      next: ({ task }) => {
        this.task.set(task);
        this.editing.set(false);
        this.saving.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.error.set(error.error?.message || 'Could not save task changes.');
        this.saving.set(false);
      },
    });
  }

  changeStatus(event: Event): void {
    const status = (event.target as HTMLSelectElement).value as TaskStatus;
    this.api.updateTaskStatus(this.taskId, status).subscribe({
      next: ({ task }) => this.task.set(task),
      error: (error: HttpErrorResponse) => this.error.set(error.error?.message || 'Could not update task status.'),
    });
  }

  addComment(): void {
    if (this.commentForm.invalid) return;
    this.commentBusy.set(true);
    this.api.addComment(this.taskId, this.commentForm.controls.body.value).subscribe({
      next: ({ comment }) => {
        this.comments.update((current) => [...current, comment]);
        this.commentForm.reset();
        this.commentBusy.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.error.set(error.error?.message || 'Could not post your comment.');
        this.commentBusy.set(false);
      },
    });
  }

  deleteComment(comment: Comment): void {
    this.api.deleteComment(this.taskId, comment.id).subscribe({
      next: () => this.comments.update((current) => current.filter((item) => item.id !== comment.id)),
      error: (error: HttpErrorResponse) => this.error.set(error.error?.message || 'Could not remove this comment.'),
    });
  }

  deleteTask(): void {
    if (!confirm('Delete this task and its comments? This cannot be undone.')) return;
    this.api.deleteTask(this.taskId).subscribe({
      next: () => this.router.navigateByUrl('/board'),
      error: (error: HttpErrorResponse) => this.error.set(error.error?.message || 'Could not delete this task.'),
    });
  }

  private loadComments(): void {
    this.api.listComments(this.taskId).subscribe({
      next: ({ comments }) => this.comments.set(comments),
      error: (error: HttpErrorResponse) => this.error.set(error.error?.message || 'Could not load comments.'),
    });
  }

  private loadPeople(): void {
    this.peopleLoading.set(true);
    this.api.listUsers().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ users }) => {
        this.people.set(users.filter((user) => user.role === 'user' && user.verified));
        this.peopleLoading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.error.set(error.error?.message || 'Could not load teammates.');
        this.peopleLoading.set(false);
      },
    });
  }
}
