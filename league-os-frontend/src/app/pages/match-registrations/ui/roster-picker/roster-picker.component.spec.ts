import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { MatchServiceApi } from '../../../../entities/match-service/api/match-service.api';
import { MatchRegistration } from '../../../../entities/match-service/model/match-service.types';
import { PlayerCardsApi } from '../../../../entities/player-card/api/player-cards.api';
import { MatchRegistrationsStore } from '../../model/match-registrations.store';
import { RosterPickerComponent } from './roster-picker.component';

describe('Roster picker', () => {
    function mount(approved = false, failedRating = false) {
        const registration: MatchRegistration = {
            match: {
                id: 13,
                tournamentId: 38,
                homeTeam: { id: 1, name: 'Арман' },
                awayTeam: { id: 2, name: 'Дизель' },
                status: 'scheduled',
                homeScore: 0,
                awayScore: 0,
            },
            team: { id: 1, name: 'Арман' },
            isApproved: approved,
            isSubmitted: approved,
            minimumPlayers: 2,
            maximumPlayers: 2,
            players: [1, 2, 3, 4].map((id) => ({
                id,
                teamPlayerId: id + 50,
                firstName: 'Игрок',
                lastName: String(id),
                shirtNumber: id,
                isCaptain: false,
                position: 'defender',
                isSelected: id === 1,
                yellowCards: 0,
                redCards: 0,
                secondYellowCards: 0,
                eligibilityStatus: id === 4 ? 'not_allowed' : 'allowed',
                eligibilityReason: id === 4 ? 'red_card_suspension' : 'none',
            })),
        };
        const cards = jasmine.createSpy().and.returnValue(
            failedRating
                ? throwError(() => new Error('Offline'))
                : of({
                      players: [
                          {
                              playerId: 2,
                              position: 'FW',
                              positionName: 'Нападающий',
                              ratings: { ovr: 85 },
                          },
                      ],
                  }),
        );
        const save = jasmine.createSpy().and.returnValue(of(registration));
        const approve = jasmine
            .createSpy()
            .and.returnValue(of({ ...registration, isSubmitted: true }));
        const refresh = jasmine.createSpy();
        TestBed.configureTestingModule({
            imports: [RosterPickerComponent],
            providers: [
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            paramMap: convertToParamMap({
                                matchId: 13,
                                teamId: 1,
                            }),
                        },
                    },
                },
                {
                    provide: Router,
                    useValue: { navigate: jasmine.createSpy() },
                },
                {
                    provide: MatchRegistrationsStore,
                    useValue: { loadMatches: refresh },
                },
                {
                    provide: MatchServiceApi,
                    useValue: {
                        getMatchRegistration: () => of(registration),
                        saveMatchRegistration: save,
                        approveMatchRegistration: approve,
                    },
                },
                {
                    provide: PlayerCardsApi,
                    useValue: { getTournamentCards: cards },
                },
            ],
        });
        const fixture = TestBed.createComponent(RosterPickerComponent);
        fixture.detectChanges();
        fixture.detectChanges();
        const root = fixture.nativeElement as HTMLElement;
        const inputs = root.querySelectorAll<HTMLInputElement>(
            'input[type=checkbox]',
        );
        return { fixture, root, inputs, cards, save, approve, refresh };
    }
    it('selects by clicking the name and submits team-player IDs for the correct match', () => {
        const { fixture, root, inputs, cards, save, approve, refresh } =
            mount();
        expect(cards).toHaveBeenCalledOnceWith(38);
        expect(root.querySelectorAll('.ovr')[1].textContent).toContain('85');
        expect(inputs[3].disabled).toBeTrue();
        expect(fixture.componentInstance.canSave()).toBeFalse();
        root.querySelectorAll<HTMLElement>('.person')[1].click();
        fixture.detectChanges();
        expect(inputs[1].checked).toBeTrue();
        expect(inputs[2].disabled).toBeTrue();
        fixture.componentInstance.query.set('№ 1');
        fixture.componentInstance.save(true);
        expect(save).toHaveBeenCalledOnceWith(13, 1, [51, 52]);
        expect(approve).toHaveBeenCalledOnceWith(13, 1);
        expect(refresh).toHaveBeenCalledTimes(1);
        fixture.detectChanges();
        expect(root.querySelector('footer [role="status"]')?.textContent)
            .toContain('Заявка отправлена судье');
    });
    it('refreshes the saved draft and shows an error when sending fails', () => {
        const { fixture, inputs, root, approve, refresh } = mount();
        approve.and.returnValue(throwError(() => new Error('Offline')));
        inputs[1].click();
        fixture.componentInstance.save(true);
        fixture.detectChanges();
        expect(refresh).toHaveBeenCalledTimes(1);
        expect(root.querySelector('footer [role="alert"]')?.textContent)
            .toContain('Заявка сохранена, но не отправлена');
        expect(root.querySelector('footer [role="status"]')).toBeNull();
    });
    it('keeps the approved roster read-only', () => {
        const { fixture, inputs, save } = mount(true);
        expect(Array.from(inputs).every((input) => input.disabled)).toBeTrue();
        fixture.componentInstance.save(false);
        expect(save).not.toHaveBeenCalled();
    });
    it('allows selection when ratings fail', () => {
        const { fixture, inputs, root } = mount(false, true);
        expect(root.querySelector('.ovr')?.textContent).toContain('—');
        inputs[1].click();
        fixture.detectChanges();
        expect(fixture.componentInstance.canSave()).toBeTrue();
    });
});
