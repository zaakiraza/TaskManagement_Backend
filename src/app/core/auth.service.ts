import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { User } from './models';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  readonly currentUser = signal<User | null>(null);
  private loaded = false;

  async loadCurrentUser(): Promise<User | null> {
    if (this.loaded) return this.currentUser();
    try {
      const response = await firstValueFrom(this.http.get<{ user: User }>(`${environment.apiUrl}/auth/me`));
      this.currentUser.set(response.user);
      console.log(response.user);
    } catch (error) {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) throw error;
      this.currentUser.set(null);
    }
    this.loaded = true;
    return this.currentUser();
  }

  async login(email: string, password: string): Promise<void> {
    const response = await firstValueFrom(
      this.http.post<{ user: User }>(`${environment.apiUrl}/auth/login`, { email, password }),
    );
    this.currentUser.set(response.user);
    this.loaded = true;
    await this.router.navigateByUrl('/board');
  }

  async verifyEmail(token: string, password: string): Promise<void> {
    await firstValueFrom(this.http.post(`${environment.apiUrl}/auth/verify-email`, { token, password }));
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`${environment.apiUrl}/auth/logout`, {}));
    } catch (error) {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) throw error;
    }
    this.currentUser.set(null);
    this.loaded = true;
    await this.router.navigateByUrl('/login');
  }
}
