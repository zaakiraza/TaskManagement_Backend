import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Comment, Task, TaskPage, TaskPriority, TaskStatus, User } from './models';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class TaskboardApi {
  private readonly http = inject(HttpClient);

  listTasks(filters: Record<string, string | number | null | undefined> = {}): Observable<TaskPage> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== null && value !== undefined && value !== '') params = params.set(key, value);
    }
    return this.http.get<TaskPage>(`${environment.apiUrl}/tasks`, { params });
  }

  getTask(id: number): Observable<{ task: Task }> {
    return this.http.get<{ task: Task }>(`${environment.apiUrl}/tasks/${id}`);
  }

  createTask(input: {
    title: string; description: string; status: TaskStatus; priority: TaskPriority;
    dueDate: string | null; assignedUserId: number;
  }): Observable<{ task: Task }> {
    return this.http.post<{ task: Task }>(`${environment.apiUrl}/tasks`, input);
  }

  updateTask(id: number, input: {
    title: string; description: string; priority: TaskPriority;
    dueDate: string | null; assignedUserId: number;
  }): Observable<{ task: Task }> {
    return this.http.patch<{ task: Task }>(`${environment.apiUrl}/tasks/${id}`, input);
  }

  updateTaskStatus(id: number, status: TaskStatus): Observable<{ task: Task }> {
    return this.http.patch<{ task: Task }>(`${environment.apiUrl}/tasks/${id}/status`, { status });
  }

  deleteTask(id: number): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}/tasks/${id}`);
  }

  listUsers(): Observable<{ users: User[] }> {
    return this.http.get<{ users: User[] }>(`${environment.apiUrl}/users`);
  }

  createUser(input: { name: string; email: string }): Observable<{ user: User; message: string }> {
    return this.http.post<{ user: User; message: string }>(`${environment.apiUrl}/users`, input);
  }

  resendVerification(id: number): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${environment.apiUrl}/users/${id}/resend-verification`, {});
  }

  listComments(taskId: number): Observable<{ comments: Comment[] }> {
    return this.http.get<{ comments: Comment[] }>(`${environment.apiUrl}/tasks/${taskId}/comments`);
  }

  addComment(taskId: number, body: string): Observable<{ comment: Comment }> {
    return this.http.post<{ comment: Comment }>(`${environment.apiUrl}/tasks/${taskId}/comments`, { body });
  }

  deleteComment(taskId: number, commentId: number): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}/tasks/${taskId}/comments/${commentId}`);
  }
}
