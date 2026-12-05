import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AssistantHistoryItem, TaskAssistantApi } from '../core/task-assistant.service';

interface ChatMessage extends AssistantHistoryItem {
  text: string;
}

@Component({
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <section>
      <div class="page-heading">
        <div>
          <span class="badge">TASKBOARD MCP</span>
          <h1>Task assistant</h1>
          <p class="subtitle">Ask about your tasks in plain language.</p>
        </div>
      </div>

      <div class="panel assistant-chat">
        <div class="assistant-messages" role="log" aria-live="polite" aria-label="Conversation">
          @for (message of messages(); track $index) {
            <article class="assistant-message" [class.assistant-message-user]="message.role === 'user'">
              <span class="assistant-message-label">{{ message.role === 'user' ? 'You' : 'Task assistant' }}</span>
              <p>{{ message.text }}</p>
            </article>
          }
          @if (sending()) {
            <article class="assistant-message">
              <span class="assistant-message-label">Task assistant</span>
              <p>Checking your tasks…</p>
            </article>
          }
        </div>

        @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }

        <div class="assistant-form">
          <label class="sr-only" for="assistant-prompt">Message the task assistant</label>
          <textarea
            id="assistant-prompt"
            [formControl]="draft"
            maxlength="1500"
            rows="2"
            placeholder="For example: Which of my tasks are high priority?"
          ></textarea>
          <button class="button" type="button" (click)="send()" [disabled]="sending() || !draft.value.trim()">Send</button>
        </div>
        <p class="assistant-note">The assistant can read tasks and comments you’re allowed to access. It can’t change task data.</p>
      </div>
    </section>
  `,
})
export class AssistantPage {
  private readonly assistant = inject(TaskAssistantApi);
  readonly draft = new FormControl('', { nonNullable: true });
  readonly messages = signal<ChatMessage[]>([
    {
      role: 'assistant',
      content: 'Ask about task status, priorities, assignments, or comments.',
      text: 'Ask about task status, priorities, assignments, or comments.',
    },
  ]);
  readonly sending = signal(false);
  readonly error = signal('');

  async send(): Promise<void> {
    const text = this.draft.value.trim();
    if (!text || this.sending()) return;

    const history: AssistantHistoryItem[] = this.messages()
      .slice(-10)
      .map(({ role, text: content }) => ({ role, content }));
    this.messages.update((messages) => [...messages, { role: 'user', content: text, text }]);
    this.draft.setValue('');
    this.sending.set(true);
    this.error.set('');

    try {
      const { reply } = await firstValueFrom(this.assistant.reply(text, history));
      this.messages.update((messages) => [...messages, { role: 'assistant', content: reply, text: reply }]);
    } catch (error) {
      this.error.set(error instanceof HttpErrorResponse
        ? error.error?.message || 'The assistant could not respond. Please try again.'
        : 'The assistant could not respond. Please try again.');
    } finally {
      this.sending.set(false);
    }
  }
}
