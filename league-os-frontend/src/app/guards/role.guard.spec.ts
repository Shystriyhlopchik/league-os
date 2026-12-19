import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { firstValueFrom, Observable } from 'rxjs';
import { SessionStore } from '../entities/user/model/session.store';
import { roleGuard } from './role.guard';

describe('Administrator routes', () => {
    for (const role of ['super_admin', 'admin', 'referee']) {
        it(
            'waits for the session on a deep link and checks ' + role,
            async () => {
                const ready = signal(false);
                const session = {
                    isInitialized: ready,
                    isLoading: () => true,
                    init: jasmine.createSpy(),
                    hasAnyRole: (...roles: string[]) =>
                        ready() && roles.includes(role),
                };
                const router = {
                    createUrlTree: jasmine
                        .createSpy()
                        .and.returnValue('redirect'),
                };
                TestBed.configureTestingModule({
                    providers: [
                        { provide: SessionStore, useValue: session },
                        { provide: Router, useValue: router },
                    ],
                });
                const guard = roleGuard(['super_admin', 'admin']);
                const result = TestBed.runInInjectionContext(() =>
                    guard({} as never, {} as never),
                ) as Observable<boolean | string>;
                const decision = firstValueFrom(result);
                TestBed.flushEffects();
                expect(router.createUrlTree).not.toHaveBeenCalled();
                expect(session.init).not.toHaveBeenCalled();
                ready.set(true);
                TestBed.flushEffects();
                expect(await decision).toBe(
                    role === 'referee' ? 'redirect' : true,
                );
                if (role === 'referee')
                    expect(router.createUrlTree).toHaveBeenCalledWith([
                        '/dashboard',
                    ]);
            },
        );
    }
});
