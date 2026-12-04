import { HttpInterceptorFn } from '@angular/common/http';
import { accessTokenStorage } from './access-token.storage';

export const credentialsInterceptor: HttpInterceptorFn = (request, next) => {
  const token = accessTokenStorage.get();
  return next(request.clone({
    withCredentials: false,
    setHeaders: token ? { Authorization: `Bearer ${token}` } : {},
  }));
};
