import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface AssistantHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

@Injectable({ providedIn: 'root' })
export class TaskAssistantApi {
  private readonly http = inject(HttpClient);

  reply(message: string, history: AssistantHistoryItem[]): Observable<{ reply: string }> {
    return this.http.post<{ reply: string }>(`${environment.apiUrl}/chat`, { message, history });
  }
}
