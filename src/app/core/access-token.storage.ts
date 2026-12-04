const storageKey = 'taskboard_access_token';

export const accessTokenStorage = {
  get(): string | null {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(storageKey);
  },
  set(token: string): void {
    localStorage.setItem(storageKey, token);
  },
  clear(): void {
    localStorage.removeItem(storageKey);
  },
};
