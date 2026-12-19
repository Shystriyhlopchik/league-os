import { inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { CanActivateFn, Router } from '@angular/router';
import { filter, map, take } from 'rxjs';
import { SessionStore } from '../entities/user/model/session.store';

export function roleGuard(roles: string[]): CanActivateFn {
    return () => {
        const sessionStore = inject(SessionStore);
        const router = inject(Router);

        const check = () =>
            sessionStore.hasAnyRole(...roles) ||
            router.createUrlTree(['/dashboard']);
        if (sessionStore.isInitialized()) return check();
        if (!sessionStore.isLoading()) {
            sessionStore.init();
        }
        return toObservable(sessionStore.isInitialized).pipe(
            filter(Boolean),
            take(1),
            map(check),
        );
    };
}
