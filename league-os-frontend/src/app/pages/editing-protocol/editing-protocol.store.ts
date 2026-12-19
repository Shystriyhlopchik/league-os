import { computed, inject, Injectable, signal } from '@angular/core';
import { EMPTY } from 'rxjs';
import { catchError, finalize, tap } from 'rxjs/operators';

import { MatchServiceApi } from '../../entities/match-service/api/match-service.api';
import { FinishedMatch } from '../../entities/match-service/model/match-service.types';

@Injectable()
export class EditingProtocolStore {
    private readonly api = inject(MatchServiceApi);

    readonly matches = signal<FinishedMatch[]>([]);
    readonly isLoading = signal(false);
    readonly error = signal<string | null>(null);
    readonly isEmpty = computed(
        () => !this.isLoading() && !this.error() && this.matches().length === 0,
    );

    loadMatches(): void {
        this.isLoading.set(true);
        this.error.set(null);

        this.api
            .getFinishedMatches()
            .pipe(
                tap((matches) => this.matches.set(matches)),
                catchError(() => {
                    this.matches.set([]);
                    this.error.set('Не удалось загрузить список матчей');
                    return EMPTY;
                }),
                finalize(() => this.isLoading.set(false)),
            )
            .subscribe();
    }
}
