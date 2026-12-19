import {
    computed,
    DestroyRef,
    inject,
    Injectable,
    signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { switchMap, finalize, Subscription } from 'rxjs';
import { MatchServiceApi } from '../../../entities/match-service/api/match-service.api';
import { RegistrationMatch } from '../../../entities/match-service/model/match-service.types';
import { SessionStore } from '../../../entities/user/model/session.store';
import { RosterRow } from './registration-board';

@Injectable()
export class MatchRegistrationsStore {
    private readonly api = inject(MatchServiceApi);
    private readonly session = inject(SessionStore);
    private readonly destroyRef = inject(DestroyRef);
    private request?: Subscription;
    private readonly matches = signal<RegistrationMatch[]>([]);
    readonly isLoading = signal(true);
    readonly error = signal<string | null>(null);
    readonly rows = computed<RosterRow[]>(() =>
        this.matches().flatMap((match) =>
            match.registrations.flatMap((summary) => {
                const team = [match.homeTeam, match.awayTeam].find(
                    (t) => t.id === summary.teamId,
                );
                return team &&
                    this.session.canManageTeam(team.id, match.communityId)
                    ? [{ ...summary, team, match }]
                    : [];
            }),
        ),
    );

    loadMatches(): void {
        this.request?.unsubscribe();
        this.isLoading.set(true);
        this.error.set(null);
        this.request = this.session
            .refreshUser()
            .pipe(
                switchMap(() => this.api.getRegistrationMatches()),
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.isLoading.set(false)),
            )
            .subscribe({
                next: (matches) => {
                    if (matches.some((m) => !Array.isArray(m.registrations))) {
                        this.error.set(
                            'Сервер не передал статусы заявок. Обновите серверную часть.',
                        );
                        return;
                    }
                    this.matches.set(matches);
                },
                error: () =>
                    this.error.set(
                        'Не удалось загрузить матчи. Проверьте подключение и повторите попытку.',
                    ),
            });
    }
}
