import { ConfirmDialogService, NotificationService } from '../../shared/ui/notification';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { PlayerCardsApi } from '../../entities/player-card/api/player-cards.api';
import { TournamentPlayerCards } from '../../entities/player-card/model/player-card.types';
import {
    SquadPlayer,
    TournamentApplicationApi,
} from '../../entities/tournament-application/tournament-application.api';
import { TeamSquadEditorComponent } from './team-squad-editor.component';

describe('TeamSquadEditorComponent', () => {
    let fixture: ComponentFixture<TeamSquadEditorComponent>;
    let component: TeamSquadEditorComponent;
    let api: jasmine.SpyObj<TournamentApplicationApi>;
    let cards: jasmine.SpyObj<PlayerCardsApi>;
    const player: SquadPlayer = {
        id: 10,
        playerId: 20,
        shirtNumber: 7,
        isCaptain: false,
        player: {
            firstName: 'Иван',
            lastName: 'Иванов',
            birthDate: '2000-01-01',
        },
    };
    beforeEach(async () => {
        api = jasmine.createSpyObj<TournamentApplicationApi>(
            'TournamentApplicationApi',
            [
                'roster',
                'ratingTournament',
                'remove',
                'search',
                'add',
                'updatePlayer',
                'createPlayer',
            ],
        );
        cards = jasmine.createSpyObj<PlayerCardsApi>('PlayerCardsApi', ['getTournamentCards']);
        api.ratingTournament.and.returnValue(of({ tournamentId: null }));
        api.roster.and.returnValue(of([player]));
        api.remove.and.returnValue(of({}));
        api.search.and.returnValue(of([]));
        api.updatePlayer.and.returnValue(of({}));
        api.createPlayer.and.returnValue(of({}));
        api.add.and.returnValue(of({ transferRequested: false }));
        await TestBed.configureTestingModule({
            imports: [TeamSquadEditorComponent],
            providers: [
                { provide: TournamentApplicationApi, useValue: api },
                { provide: PlayerCardsApi, useValue: cards },
            ],
        }).compileComponents();
        fixture = TestBed.createComponent(TeamSquadEditorComponent);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('communityId', 1);
        fixture.componentRef.setInput('teamId', 3);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
    });
    it('renders a compact roster and hides search and creation until requested', () => {
        expect(fixture.nativeElement.textContent).toContain(
            'Иванов Иван',
        );
        expect(
            fixture.nativeElement.querySelector('.player-row'),
        ).not.toBeNull();
        expect(fixture.nativeElement.querySelector('input')).toBeNull();
        expect(fixture.nativeElement.querySelector('.row-menu')).not.toBeNull();
    });
    it('matches tournament photos and OVR by player ID and clears them for a new team', async () => {
        api.ratingTournament.and.returnValues(of({ tournamentId: 6 }), of({ tournamentId: null }));
        cards.getTournamentCards.and.returnValue(of({
            tournamentName: 'Кубок лиги',
            players: [
                { playerId: player.id, ratings: { ovr: 70 } },
                { playerId: player.playerId, photoUrl: 'uploads/test.jpg', ratings: { ovr: 92 } },
            ],
        } as TournamentPlayerCards));
        fixture.componentRef.setInput('teamId', 4);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        const root = fixture.nativeElement as HTMLElement;
        expect(api.ratingTournament).toHaveBeenCalledWith(1, 4);
        expect(cards.getTournamentCards).toHaveBeenCalledOnceWith(6);
        expect(root.querySelector('.rating-source')?.textContent).toContain('Кубок лиги');
        expect(root.querySelector('.ovr b')?.textContent).toBe('92');
        expect(root.querySelector('.ovr')?.getAttribute('data-tier')).toBe('elite');
        expect(root.querySelector('.avatar img')?.getAttribute('src')).toBe('/uploads/test.jpg');
        fixture.componentRef.setInput('teamId', 5);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        expect(root.querySelector('.avatar img')).toBeNull();
        expect(root.querySelector('.rating-source')).toBeNull();
        expect(root.querySelector('.ovr b')?.textContent).toBe('—');
    });

    it('retains the profile photo and roster if ratings fail, falling back to initials on image error', async () => {
        api.ratingTournament.and.returnValue(of({ tournamentId: 6 }));
        cards.getTournamentCards.and.returnValue(throwError(() => new Error('offline')));
        api.roster.and.returnValue(of([{
            ...player, player: { ...player.player, photoUrl: '/uploads/profile.jpg' },
        }]));
        fixture.componentRef.setInput('teamId', 4);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        const root = fixture.nativeElement as HTMLElement;
        const photo = root.querySelector<HTMLImageElement>('.avatar img')!;
        expect(photo.getAttribute('src')).toBe('/uploads/profile.jpg');
        photo.dispatchEvent(new Event('error'));
        expect(photo.hidden).toBeTrue();
        expect(root.querySelector('.avatar')?.textContent).toContain('ИИ');
        expect(root.querySelector('.ovr b')?.textContent).toBe('—');
        expect(component.error()).toBe('');
        expect(component.loaded()).toBeTrue();
    });

    it('filters the current team by name, exact number, captain and position', () => {
        const second = {
            ...player, id: 11, playerId: 21, shirtNumber: 17, isCaptain: true,
            player: { firstName: 'Пётр', lastName: 'Соколов', position: 'goalkeeper' },
        };
        component.roster.set([player, second]);
        fixture.detectChanges();
        const input = fixture.nativeElement.querySelector('.filter input');
        for (const search of ['СОКОЛ петр', 'вратарь', 'капитан', '№17']) {
            input.value = search;
            input.dispatchEvent(new Event('input'));
            fixture.detectChanges();
            expect(component.visibleRoster().map(row => row.link.id)).toEqual([11]);
        }
        component.query.set('7');
        expect(component.visibleRoster().map(row => row.link.id)).toEqual([10]);
        component.query.set('99');
        fixture.detectChanges();
        fixture.nativeElement.querySelector('.empty-state button').click();
        expect(component.visibleRoster().length).toBe(2);
        expect(api.search).not.toHaveBeenCalled();
    });

    it('distinguishes defenders from midfielders in the position filter', () => {
        component.roster.set(['defender', 'midfielder'].map((position, id) => ({
            ...player, id, player: { ...player.player, position },
        })));
        component.query.set('защитник');
        expect(component.visibleRoster().map(row => row.position)).toEqual(['Защитник']);
    });

    it('clears the roster filter when switching teams', async () => {
        component.query.set('Пётр');
        fixture.componentRef.setInput('teamId', 4);
        fixture.detectChanges();
        await fixture.whenStable();
        expect(component.query()).toBe('');
        expect(api.roster).toHaveBeenCalledWith(1, 4);
    });

    it('starts with search, then offers creating a player after searching', async () => {
        await component.startAdd();
        fixture.detectChanges();
        expect(
            fixture.nativeElement.querySelector('input[name="search"]'),
        ).not.toBeNull();
        expect(fixture.nativeElement.querySelector('.new-player')).toBeNull();
        component.search = 'Иванов';
        await component.searchPlayers();
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain(
            'Нужного игрока нет — создать карточку',
        );
        expect(component.shirtNumber).not.toBe(7);
    });
    it('does not remove a player when the named confirmation is cancelled', async () => {
        const confirm = spyOn(TestBed.inject(ConfirmDialogService), 'confirm').and.resolveTo(false);
        await component.remove(player);
        expect(confirm.calls.mostRecent().args[0]).toContain('Иванов Иван');
        expect(confirm.calls.mostRecent().args[0]).toContain(
            'Утверждённые заявки',
        );
        expect(api.remove).not.toHaveBeenCalled();
    });
    it('removes a confirmed player using the community-scoped endpoint', async () => {
        spyOn(TestBed.inject(ConfirmDialogService), 'confirm').and.resolveTo(true);
        await component.remove(player);
        expect(api.remove).toHaveBeenCalledOnceWith(1, 3, 10);
        expect(TestBed.inject(NotificationService).visible().at(-1)?.detail).toContain(
            'Утверждённые заявки турниров и протоколы не изменены',
        );
    });
    it('preserves unfinished player creation after cancelling close', async () => {
        await component.startAdd();
        component.showNew.set(true);
        component.newPlayer.firstName = 'Пётр';
        spyOn(TestBed.inject(ConfirmDialogService), 'confirm').and.resolveTo(false);
        await component.closeAdd();
        expect(component.showAdd()).toBeTrue();
        expect(component.hasUnsavedChanges()).toBeTrue();
        expect(component.newPlayer.firstName).toBe('Пётр');
    });
    it('saves number and captain together without exposing extra per-row forms', async () => {
        await component.startEdit(player);
        component.editNumber = 9;
        component.editCaptain = true;
        expect(component.hasUnsavedChanges()).toBeTrue();
        await component.update(
            player,
            component.editCaptain,
            component.editNumber,
        );
        expect(api.updatePlayer).toHaveBeenCalledWith(3, 10, {
            shirtNumber: 9,
            isCaptain: true,
        });
        expect(component.editingPlayer()).toBeNull();
    });
    it('keeps the transfer workflow instead of duplicating a player', async () => {
        api.add.and.returnValue(of({ transferRequested: true }));
        await component.add(20);
        expect(TestBed.inject(NotificationService).visible().at(-1)?.title).toContain(
            'До подтверждения игрок остаётся в прежней команде',
        );
        expect(api.createPlayer).not.toHaveBeenCalled();
    });
    it('prevents adding beyond the displayed squad limit', async () => {
        component.roster.set(
            Array.from({ length: 12 }, (_, id) => ({ ...player, id })),
        );
        await component.startAdd();
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Состав заполнен');
        expect(component.showAdd()).toBeFalse();
    });
});
