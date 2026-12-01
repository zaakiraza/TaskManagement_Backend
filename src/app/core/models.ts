export type UserRole = 'admin' | 'user';
export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  verified: boolean;
  createdAt: string;
}

export interface Task {
  id: number;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  assignedUser: Pick<User, 'id' | 'name'> & Partial<Pick<User, 'email'>>;
  createdById: number;
  createdAt: string;
  updatedAt: string;
}

export interface Comment {
  id: number;
  taskId: number;
  body: string;
  createdAt: string;
  author: Pick<User, 'id' | 'name'>;
}

export interface TaskPage {
  tasks: Task[];
  pagination: { page: number; limit: number; total: number; pages: number };
}
