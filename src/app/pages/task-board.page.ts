import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { catchError, debounceTime, distinctUntilChanged, of, startWith, switchMap, tap } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { TaskboardApi } from '../core/taskboard-api.service';
import { Task, TaskStatus, User } from '../core/models';

const columns: { status: TaskStatus; label: string }[] = [
  { status: 'todo', label: 'To do' },
  { status: 'in_progress', label: 'In progress' },
  { status: 'done', label: 'Done' },
];

@Component({
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink],
  template: `
    <section>
      <div class="page-heading">
        <div>
          <span class="badge">{{ isAdmin() ? 'TEAM WORKSPACE' : 'YOUR WORKSPACE' }}</span>
          <h1>{{ isAdmin() ? 'Team taskboard' : 'My taskboard' }}</h1>
          <p class="subtitle">{{ isAdmin() ? 'Assign work, follow progress, and keep everyone aligned.' : 'Your tasks, priorities, and next steps in one place.' }}</p>
        </div>
        @if (isAdmin()) {
          <a class="button" routerLink="/admin/tasks/new">＋ Create task</a>
        }
      </div>

      <div class="stats-row">
        <article class="panel stat-card"><span class="stat-label">Tasks on page</span><strong class="stat-value">{{ total() }}</strong></article>
        <article class="panel stat-card"><span class="stat-label">To do</span><strong class="stat-value">{{ countByStatus('todo') }}</strong></article>
        <article class="panel stat-card"><span class="stat-label">In progress</span><strong class="stat-value">{{ countByStatus('in_progress') }}</strong></article>
        <article class="panel stat-card"><span class="stat-label">Completed</span><strong class="stat-value">{{ countByStatus('done') }}</strong></article>
      </div>

      <form class="panel filter-bar" [formGroup]="filters">
        <input class="filter-control search-control" formControlName="search" placeholder="Search tasks…" aria-label="Search tasks">
        <select class="filter-control" formControlName="status" aria-label="Filter by status">
          <option value="">All statuses</option>
          <option value="todo">To do</option><option value="in_progress">In progress</option><option value="done">Done</option>
        </select>
        <select class="filter-control" formControlName="priority" aria-label="Filter by priority">
          <option value="">All priorities</option>
          <option value="high">High priority</option><option value="medium">Medium priority</option><option value="low">Low priority</option>
        </select>
        @if (isAdmin()) {
          <select class="filter-control" formControlName="assigneeId" aria-label="Filter by assignee">
            <option value="">Everyone</option>
            @for (person of people(); track person.id) {
              <option [value]="person.id">{{ person.name }}</option>
            }
          </select>
        }
      </form>

      @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }
      @if (loading()) { <div class="panel loading">Loading tasks…</div> }
      @else if (tasks().length === 0) {
        <div class="panel empty-state">No tasks match these filters. Try changing your search or filters.</div>
      } @else {
        <div class="board-grid">
          @for (column of columns; track column.status) {
            <section class="board-column" [attr.aria-label]="column.label + ' tasks'">
              <h2 class="column-heading">{{ column.label }} <span class="count-pill">{{ tasksFor(column.status).length }}</span></h2>
              <div class="task-list">
                @for (task of tasksFor(column.status); track task.id) {
                  <article class="task-card">
                    @if (canOpenTask(task)) {
                      <a class="task-title" [routerLink]="['/tasks', task.id]">{{ task.title }}</a>
                    } @else {
                      <span class="task-title">{{ task.title }}</span>
                    }
                    @if (task.description) { <p class="task-description">{{ task.description }}</p> }
                    <div class="task-meta">
                      <span class="badge" [class.badge-high]="task.priority === 'high'" [class.badge-medium]="task.priority === 'medium'" [class.badge-low]="task.priority === 'low'">{{ task.priority }}</span>
                      @if (task.dueDate) { <span>Due {{ task.dueDate | date:'mediumDate':'UTC' }}</span> }
                    </div>
                    <div class="task-card-footer">
                      <span class="task-assignee">Assigned to {{ isAssignedToMe(task) ? 'me' : task.assignedUser.name }}</span>
                      <div class="inline-actions">
                        @if (canOpenTask(task)) {
                          <a class="link-button" [routerLink]="['/tasks', task.id]" [attr.aria-label]="'Open task: ' + task.title">Open task →</a>
                          <select class="filter-control" [value]="task.status" (change)="changeStatus(task, $event)" [attr.aria-label]="'Change status for ' + task.title">
                            <option value="todo">To do</option><option value="in_progress">In progress</option><option value="done">Done</option>
                          </select>
                        } @else {
                          <span class="task-assignee">Read only</span>
                        }
                      </div>
                    </div>
                  </article>
                }
                @if (tasksFor(column.status).length === 0) {
                  <div class="empty-state">Nothing here yet</div>
                }
              </div>
            </section>
          }
        </div>
        @if (pages() > 1) {
          <div class="inline-actions" style="justify-content:center; margin-top:20px">
            <button class="button button-quiet" [disabled]="page() <= 1" (click)="movePage(-1)">Previous</button>
            <span class="subtitle">Page {{ page() }} of {{ pages() }}</span>
            <button class="button button-quiet" [disabled]="page() >= pages()" (click)="movePage(1)">Next</button>
          </div>
        }
      }
    </section>
  `,
})
export class TaskBoardPage {
  private readonly api = inject(TaskboardApi);
  private readonly destroyRef = inject(DestroyRef);
  readonly auth = inject(AuthService);
  readonly isAdmin = computed(() => this.auth.currentUser()?.role === 'admin');
  readonly columns = columns;
  readonly tasks = signal<Task[]>([]);
  readonly people = signal<User[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly page = signal(1);
  readonly pages = signal(1);
  readonly total = computed(() => this.tasks().length);
  readonly filters = new FormGroup({
    search: new FormControl('', { nonNullable: true }),
    status: new FormControl('', { nonNullable: true }),
    priority: new FormControl('', { nonNullable: true }),
    assigneeId: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    if (this.isAdmin()) {
      this.api.listUsers().subscribe({
        next: ({ users }) => this.people.set(users.filter((person) => person.role === 'user')),
        error: () => this.error.set('Could not load the user list for filtering.'),
      });
    }

    this.filters.valueChanges.pipe(
      startWith(this.filters.getRawValue()),
      debounceTime(250),
      distinctUntilChanged((previous, current) => JSON.stringify(previous) === JSON.stringify(current)),
      tap(() => { this.page.set(1); this.loading.set(true); this.error.set(''); }),
      switchMap((values) => this.api.listTasks({
        ...values,
        assigneeId: values.assigneeId ? Number(values.assigneeId) : undefined,
        page: this.page(),
        limit: 30,
      }).pipe(
        catchError((error: unknown) => {
          this.error.set(error instanceof HttpErrorResponse
            ? error.error?.message || 'Could not load tasks.'
            : 'Could not load tasks.');
          return of(null);
        }),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((response) => {
      if (response) {
        this.tasks.set(response.tasks);
        this.pages.set(Math.max(response.pagination.pages, 1));
      }
      this.loading.set(false);
    });
  }

  countByStatus(status: TaskStatus): number {
    return this.tasks().filter((task) => task.status === status).length;
  }

  tasksFor(status: TaskStatus): Task[] {
    return this.tasks().filter((task) => task.status === status);
  }

  isAssignedToMe(task: Task): boolean {
    return task.assignedUser.id === this.auth.currentUser()?.id;
  }

  canOpenTask(task: Task): boolean {
    return this.isAdmin() || this.isAssignedToMe(task);
  }

  movePage(delta: number): void {
    this.page.update((current) => current + delta);
    this.loadPage();
  }

  private loadPage(): void {
    const values = this.filters.getRawValue();
    this.loading.set(true);
    this.api.listTasks({
      ...values,
      assigneeId: values.assigneeId ? Number(values.assigneeId) : undefined,
      page: this.page(),
      limit: 30,
    }).subscribe({
      next: (response) => {
        this.tasks.set(response.tasks);
        this.pages.set(Math.max(response.pagination.pages, 1));
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.error.set(error.error?.message || 'Could not load tasks.');
        this.loading.set(false);
      },
    });
  }

  changeStatus(task: Task, event: Event): void {
    const status = (event.target as HTMLSelectElement).value as TaskStatus;
    this.api.updateTaskStatus(task.id, status).subscribe({
      next: () => this.loadPage(),
      error: (error: HttpErrorResponse) => this.error.set(error.error?.message || 'Could not update task status.'),
    });
  }
}
