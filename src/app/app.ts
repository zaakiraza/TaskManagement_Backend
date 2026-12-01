import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';

@Component({
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-root',
  templateUrl: './app.html',
})
export class App {
  readonly auth = inject(AuthService);
  readonly signOutError = signal('');

  async signOut(): Promise<void> {
    this.signOutError.set('');
    try {
      await this.auth.logout();
    } catch {
      this.signOutError.set('Could not sign out because the server is unreachable. Please try again.');
    }
  }
}