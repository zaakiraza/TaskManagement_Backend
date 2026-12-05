import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/login.page').then((module) => module.LoginPage),
  },
  {
    path: 'auth/verify',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/verify-email.page').then((module) => module.VerifyEmailPage),
  },
  {
    path: 'board',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/task-board.page').then((module) => module.TaskBoardPage),
  },
  {
    path: 'assistant',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/assistant.page').then((module) => module.AssistantPage),
  },
  {
    path: 'tasks/:taskId',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/task-detail.page').then((module) => module.TaskDetailPage),
  },
  {
    path: 'admin/users',
    canActivate: [roleGuard('admin')],
    loadComponent: () => import('./pages/users.page').then((module) => module.UsersPage),
  },
  {
    path: 'admin/tasks/new',
    canActivate: [roleGuard('admin')],
    loadComponent: () => import('./pages/create-task.page').then((module) => module.CreateTaskPage),
  },
  { path: '', pathMatch: 'full', redirectTo: 'board' },
  { path: '**', redirectTo: 'board' },
];
