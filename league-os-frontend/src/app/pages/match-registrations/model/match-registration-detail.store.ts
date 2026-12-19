import { NotificationService } from '../../../shared/ui/notification';
import { computed, inject, Injectable, signal } from '@angular/core';
import { EMPTY } from 'rxjs';
import { catchError, finalize, switchMap, tap } from 'rxjs/operators';

import { MatchServiceApi } from '../../../entities/match-service/api/match-service.api';
import { MatchRegistration } from '../../../entities/match-service/model/match-service.types';

@Injectable()
export class MatchRegistrationDetailStore {
    private readonly notifications = inject(NotificationService);
    private readonly api = inject(MatchServiceApi);

    readonly registration = signal<MatchRegistration | null>(null);
    readonly selectedIds = signal<Set<number>>(new Set());
    readonly isLoading = signal(false);
    readonly isSaving = signal(false);
    readonly isApproving = signal(false);
    readonly isDirty = signal(false);
    readonly error = signal<string | null>(null);
    readonly selectedCount = computed(() => this.selectedIds().size);

    load(
        matchId: number,
        teamId: number,
        correctionMode = false,
        officialMode = false,
    ): void {
        this.isLoading.set(true);
        this.error.set(null);

        const request = correctionMode
            ? this.api.getFinishedMatchRegistration(matchId, teamId)
            : officialMode
              ? this.api.getMatchRegistrationByOfficial(matchId, teamId)
              : this.api.getMatchRegistration(matchId, teamId);

        request
            .pipe(
                tap((registration) => this.applyRegistration(registration)),
                catchError((error) => {
                    this.error.set(
                        error?.error?.message || 'Не удалось загрузить заявку',
                    );

                    return EMPTY;
                }),
                finalize(() => this.isLoading.set(false)),
            )
            .subscribe();
    }

    toggle(teamPlayerId: number, checked: boolean): void {
        const selectedIds = new Set(this.selectedIds());

        checked
            ? selectedIds.add(teamPlayerId)
            : selectedIds.delete(teamPlayerId);
        this.selectedIds.set(selectedIds);
        this.isDirty.set(true);
    }

    save(
        matchId: number,
        teamId: number,
        correctionMode = false,
        officialMode = false,
        onSuccess?: () => void,
        reason = '',
    ): void {
        this.isSaving.set(true);
        this.error.set(null);

        const request = correctionMode
            ? this.api.saveFinishedMatchRegistration(
                  matchId,
                  teamId,
                  [...this.selectedIds()],
                  reason,
              )
            : officialMode
              ? this.api.saveMatchRegistrationByOfficial(
                    matchId,
                    teamId,
                    [...this.selectedIds()],
                    reason,
                )
              : this.api.saveMatchRegistration(matchId, teamId, [
                    ...this.selectedIds(),
                ]);

        request
            .pipe(
                tap((registration) => {
                    this.applyRegistration(registration);
                    this.notifications.success(
                        correctionMode
                            ? 'Протокол участников сохранён'
                            : officialMode
                              ? 'Состав команды сохранён и утверждён'
                              : 'Заявка сохранена',
                    );
                    onSuccess?.();
                }),
                catchError((error) => {
                    this.error.set(
                        error?.error?.message || 'Не удалось сохранить заявку',
                    );

                    return EMPTY;
                }),
                finalize(() => this.isSaving.set(false)),
            )
            .subscribe();
    }

    returnToTeam(matchId: number, teamId: number, reason: string) {
        if (this.isSaving() || this.isApproving()) return;
        if (reason.trim().length < 5) {
            this.error.set('Укажите комментарий не короче 5 символов');
            return;
        }
        this.isSaving.set(true);
        this.error.set(null);
        this.api
            .returnMatchRegistration(matchId, teamId, reason.trim())
            .pipe(
                tap((registration) => {
                    this.applyRegistration(registration);
                    this.notifications.success('Состав возвращён команде на доработку');
                }),
                catchError((error) => {
                    this.error.set(
                        error?.error?.message || 'Не удалось вернуть состав',
                    );
                    return EMPTY;
                }),
                finalize(() => this.isSaving.set(false)),
            )
            .subscribe();
    }

    approve(matchId: number, teamId: number, onSaved?: () => void): void {
        this.isApproving.set(true);
        this.error.set(null);

        this.api
            .saveMatchRegistration(matchId, teamId, [...this.selectedIds()])
            .pipe(
                switchMap(() =>
                    this.api.approveMatchRegistration(matchId, teamId).pipe(
                        // PUT already persisted the draft, even when the subsequent send failed.
                        catchError((error) => {
                            onSaved?.();
                            this.error.set(
                                error?.error?.message ||
                                    'Заявка сохранена, но не отправлена. Попробуйте ещё раз.',
                            );
                            return EMPTY;
                        }),
                    ),
                ),
                tap((registration) => {
                    this.applyRegistration(registration);
                    this.notifications.success('Заявка отправлена судье');
                    onSaved?.();
                }),
                catchError((error) => {
                    this.error.set(
                        error?.error?.message || 'Не удалось сохранить заявку',
                    );

                    return EMPTY;
                }),
                finalize(() => this.isApproving.set(false)),
            )
            .subscribe();
    }

    private applyRegistration(registration: MatchRegistration): void {
        this.registration.set(registration);
        this.selectedIds.set(
            new Set(
                registration.players
                    .filter((player) => player.isSelected)
                    .map((player) => player.teamPlayerId),
            ),
        );
        this.isDirty.set(false);
    }
}
