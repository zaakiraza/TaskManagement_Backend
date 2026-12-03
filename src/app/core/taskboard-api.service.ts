import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Comment, Task, TaskPage, TaskPriority, TaskStatus, User } from './models';

const API = 'https://task-management-delta-amber.vercel.app/api';

@Injectable({ providedIn: 'root' })
export class TaskboardApi {
  private readonly http = inject(HttpClient);

  listTasks(filters: Record<string, string | number | null | undefined> = {}): Observable<TaskPage> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== null && value !== undefined && value !== '') params = params.set(key, value);
    }
    return this.http.get<TaskPage>(`${API}/tasks`, { params });
  }

  getTask(id: number): Observable<{ task: Task }> {
    return this.http.get<{ task: Task }>(`${API}/tasks/${id}`);
  }

  createTask(input: {
    title: string; description: string; status: TaskStatus; priority: TaskPriority;
    dueDate: string | null; assignedUserId: number;
  }): Observable<{ task: Task }> {
    return this.http.post<{ task: Task }>(`${API}/tasks`, input);
  }

  updateTask(id: number, input: {
    title: string; description: string; priority: TaskPriority;
    dueDate: string | null; assignedUserId: number;
  }): Observable<{ task: Task }> {
    return this.http.patch<{ task: Task }>(`${API}/tasks/${id}`, input);
  }

  updateTaskStatus(id: number, status: TaskStatus): Observable<{ task: Task }> {
    return this.http.patch<{ task: Task }>(`${API}/tasks/${id}/status`, { status });
  }

  deleteTask(id: number): Observable<void> {
    return this.http.delete<void>(`${API}/tasks/${id}`);
  }

  listUsers(): Observable<{ users: User[] }> {
    return this.http.get<{ users: User[] }>(`${API}/users`);
  }

  createUser(input: { name: string; email: string }): Observable<{ user: User; message: string }> {
    return this.http.post<{ user: User; message: string }>(`${API}/users`, input);
  }

  resendVerification(id: number): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${API}/users/${id}/resend-verification`, {});
  }

  listComments(taskId: number): Observable<{ comments: Comment[] }> {
    return this.http.get<{ comments: Comment[] }>(`${API}/tasks/${taskId}/comments`);
  }

  addComment(taskId: number, body: string): Observable<{ comment: Comment }> {
    return this.http.post<{ comment: Comment }>(`${API}/tasks/${taskId}/comments`, { body });
  }

  deleteComment(taskId: number, commentId: number): Observable<void> {
    return this.http.delete<void>(`${API}/tasks/${taskId}/comments/${commentId}`);
  }
}
