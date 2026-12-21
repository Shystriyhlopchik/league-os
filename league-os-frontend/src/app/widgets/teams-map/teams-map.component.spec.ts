import { NO_ERRORS_SCHEMA } from '@angular/core';
import { By } from '@angular/platform-browser';
import { DatePipe } from '@angular/common';
import { StatisticsImageComponent } from '../../shared/ui/statistics-image.component';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, RouterLink } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { TeamMapApi, TeamMapView } from '../../entities/team/api/team-map.api';
import {
    TeamOverview,
    TeamPublicApi,
} from '../../entities/team/api/team-public.api';
import { TeamsMapComponent } from './teams-map.component';

describe('Geographic team map explorer', () => {
    let fixture: ComponentFixture<TeamsMapComponent>,
        component: TeamsMapComponent;
    let api: jasmine.SpyObj<TeamMapApi>,
        publicTeams: jasmine.SpyObj<TeamPublicApi>;
    const data: TeamMapView = {
        community: { id: 1, name: 'Лига' },
        teams: [
            {
                id: 2,
                name: 'Команда центра',
                slug: 'club',
                logoUrl: '/logo.png',
                city: 'Чебоксары',
                foundedYear: 2026,
                location: {
                    latitude: 56.13,
                    longitude: 47.25,
                    district: 'Калининский',
                    label: 'Тестовая территория',
                    kind: 'origin',
                },
            },
            {
                id: 3,
                name: 'Команда без точки',
                slug: 'unknown',
                logoUrl: null,
                city: 'Чебоксары',
                foundedYear: null,
                location: null,
            },
        ],
    };
    const overview = (name = 'Турнир'): TeamOverview => ({
        team: {} as never,
        communityId: 1,
        communities: [],
        roster: [],
        videos: [],
        matches: [],
        tournaments: [
            {
                id: 10,
                name,
                seasonId: 1,
                seasonName: 'Сезон',
                year: 2026,
                status: 'in_progress',
                completed: false,
                place: null,
                result: '',
            },
        ],
    });
    async function settle() {
        await fixture.whenStable();
        fixture.detectChanges();
    }
    beforeEach(async () => {
        api = jasmine.createSpyObj('TeamMapApi', ['load']);
        api.load.and.returnValue(of(data));
        publicTeams = jasmine.createSpyObj('TeamPublicApi', ['overview']);
        publicTeams.overview.and.returnValue(of(overview()));
        await TestBed.configureTestingModule({
            imports: [TeamsMapComponent],
            providers: [
                provideRouter([]),
                { provide: TeamMapApi, useValue: api },
                { provide: TeamPublicApi, useValue: publicTeams },
            ],
        })
            .overrideComponent(TeamsMapComponent, {
                set: {
                    imports: [StatisticsImageComponent, RouterLink, DatePipe],
                    schemas: [NO_ERRORS_SCHEMA],
                },
            })
            .compileComponents();
        fixture = TestBed.createComponent(TeamsMapComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
        await settle();
    });
    it('uses the public community API and never invents geography for a team', () => {
        expect(api.load).toHaveBeenCalledTimes(1);
        expect(component.teams().length).toBe(2);
        expect(component.points().length).toBe(1);
        expect(component.points()[0]).toEqual(
            jasmine.objectContaining({
                id: 2,
                latitude: 56.13,
                longitude: 47.25,
            }),
        );
        expect(
            fixture.nativeElement.querySelector('.teams-map__image'),
        ).toBeNull();
        expect(
            fixture.nativeElement.querySelectorAll('.team-choice').length,
        ).toBe(2);
    });
    it('shows all teams without a search form and only places confirmed points on the map', () => {
        expect(
            fixture.nativeElement.querySelector('input, select, .map-filters'),
        ).toBeNull();
        expect(
            fixture.nativeElement.querySelector('app-city-map'),
        ).not.toBeNull();
        expect(
            fixture.nativeElement.querySelectorAll('.team-choice .pin').length,
        ).toBe(1);
        expect(
            fixture.nativeElement
                .querySelector('header a')
                .getAttribute('href'),
        ).toBe('/team');
    });
    it('shows a local city map without invented pins when no locations are public', () => {
        component.data.set({ ...data, teams: [data.teams[1]] });
        fixture.detectChanges();
        expect(
            fixture.nativeElement.querySelector('.preview img'),
        ).not.toBeNull();
        expect(fixture.nativeElement.querySelector('app-city-map')).toBeNull();
        fixture.nativeElement.querySelector('.caption button').click();
        fixture.detectChanges();
        expect(
            fixture.nativeElement.querySelector('app-city-map'),
        ).not.toBeNull();
        expect(component.points()).toEqual([]);
    });
    it('returns to the same team in the list and ignores a pending response after going back', async () => {
        const response = new Subject<TeamOverview>();
        publicTeams.overview.and.returnValue(response);
        const pending = component.selectTeam(2);
        fixture.detectChanges();
        fixture.nativeElement.querySelector('.back').click();
        fixture.detectChanges();
        response.next(overview());
        await pending;
        await settle();
        expect(component.overview()).toBeNull();
        expect(component.selectedTeam()).toBeNull();
        expect(document.activeElement).toBe(
            fixture.nativeElement.querySelector('[data-team-id="2"]'),
        );
    });
    it('opens the same team panel from a marker and restores the list on Escape', async () => {
        fixture.debugElement
            .query(By.css('app-city-map'))
            .triggerEventHandler('selected', 2);
        await settle();
        const panel = fixture.nativeElement.querySelector('.team-detail');
        expect(panel.textContent).toContain('Калининский');
        expect(panel.querySelector('h3').textContent).toContain(
            'Команда центра',
        );
        expect(fixture.nativeElement.querySelector('.team-list')).toBeNull();
        panel.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
        );
        await settle();
        expect(
            fixture.nativeElement.querySelectorAll('.team-choice').length,
        ).toBe(2);
    });
    it('opens a real team card on click, not incidental hover', async () => {
        const choice =
            fixture.nativeElement.querySelector('[data-team-id="2"]');
        choice.dispatchEvent(new MouseEvent('mouseenter'));
        fixture.detectChanges();
        expect(component.selectedTeam()).toBeNull();
        choice.click();
        await settle();
        expect(component.selectedTeam()?.id).toBe(2);
        expect(publicTeams.overview).toHaveBeenCalledWith(2, 1);
        expect(
            fixture.nativeElement
                .querySelector('.team-link')
                .getAttribute('href'),
        ).toBe('/team/2?communityId=1');
        expect(fixture.nativeElement.textContent).toContain(
            'Тестовая территория',
        );
    });
    it('keeps teams without coordinates accessible without a fake marker or archive photograph', async () => {
        await component.selectTeam(3);
        await settle();
        expect(fixture.nativeElement.textContent).toContain(
            'Территория команды пока не подтверждена',
        );
        expect(fixture.nativeElement.querySelector('.team-photo')).toBeNull();
        expect(component.points().length).toBe(1);
    });
    it('shows the actual upcoming match in Moscow time', async () => {
        const view = overview();
        view.matches = [
            {
                id: 7,
                tournamentId: 10,
                tournamentName: 'Турнир',
                matchDatetime: '2030-01-01T14:30:00',
                round: null,
                status: 'scheduled',
                homeScore: null,
                awayScore: null,
                winnerTeamId: null,
                venue: 'Площадка',
                homeTeam: { id: 2, name: 'Свои', logoUrl: null },
                awayTeam: { id: 3, name: 'Гости', logoUrl: null },
            },
        ];
        publicTeams.overview.and.returnValue(of(view));
        await component.selectTeam(2);
        await settle();
        expect(fixture.nativeElement.textContent).toContain('Свои — Гости');
        expect(fixture.nativeElement.textContent).toContain('01.01.2030 14:30');
    });
    it('does not allow a late previous request to overwrite the selected team details', async () => {
        const response = new Subject<TeamOverview>();
        publicTeams.overview.and.returnValue(response);
        const old = component.selectTeam(2);
        publicTeams.overview.and.returnValue(of(overview('Второй турнир')));
        await component.selectTeam(3);
        response.next(overview('Устаревший турнир'));
        response.complete();
        await old;
        expect(component.overview()?.tournaments[0].name).toBe('Второй турнир');
    });
    it('retains the identity and location if extra details fail', async () => {
        publicTeams.overview.and.returnValue(
            throwError(() => new Error('offline')),
        );
        await component.selectTeam(2);
        await settle();
        expect(component.selectedTeam()?.name).toBe('Команда центра');
        expect(component.detailsLoading()).toBeFalse();
        expect(
            fixture.nativeElement.querySelector('.team-link'),
        ).not.toBeNull();
    });
    it('shows a recoverable error when the team API fails', async () => {
        api.load.and.returnValue(throwError(() => new Error('offline')));
        await component.load();
        await settle();
        expect(component.failed()).toBeTrue();
        expect(
            fixture.nativeElement.querySelector('[role=alert]'),
        ).not.toBeNull();
    });
    it('ignores unknown team IDs', async () => {
        await component.selectTeam(999);
        expect(component.selectedTeam()).toBeNull();
        expect(publicTeams.overview).not.toHaveBeenCalled();
    });
});
