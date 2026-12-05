import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { TaskAssistantApi } from '../core/task-assistant.service';
import { AssistantPage } from './assistant.page';

describe('AssistantPage', () => {
  it('sends the prompt without submitting a browser form', async () => {
    let sentMessage = '';
    const assistantApi = {
      reply: (message: string) => {
        sentMessage = message;
        return of({ reply: 'You have one task.' });
      },
    };
    await TestBed.configureTestingModule({
      imports: [AssistantPage],
      providers: [{ provide: TaskAssistantApi, useValue: assistantApi }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AssistantPage);
    fixture.componentInstance.draft.setValue('What tasks do I have?');
    fixture.detectChanges();
    fixture.nativeElement.querySelector('button').click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(sentMessage).toBe('What tasks do I have?');
    expect(fixture.nativeElement.textContent).toContain('You have one task.');
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
  });
});
