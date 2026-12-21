import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SessionStore } from '../../../../entities/user/model/session.store';
import { User } from '../../../../entities/user/model/user.types';
import { environment } from '../../../../../environments/environment';
import { DashboardPageComponent } from './dashboard-page.component';

describe('DashboardPageComponent', () => {
    const user: User = {
        id: 910001,
        email: null,
        username: 'test',
        firstName: 'Иван',
        lastName: 'Иванов',
        roles: ['user'],
    };
    const admin: User = {
        ...user,
        communities: [{ id: 1, name: 'Лига', slug: 'liga', role: 'admin' }],
    };
    let fixture: ComponentFixture<DashboardPageComponent>;
    let session: SessionStore;
    let http: HttpTestingController;
    let page: DashboardPageComponent;

    function start(account: User, builder = false) {
        session.user.set(account);
        fixture = TestBed.createComponent(DashboardPageComponent);
        page = fixture.componentInstance;
        http.expectOne(environment.apiUrl + '/feature-flags').flush({
            tournamentBuilder: builder,
            multiStagePublicView: false,
        });
        fixture.detectChanges();
    }

    const routes = () => page.availableActions().map((a) => a.route);
    const pins = () => page.favorites().map((a) => a.route);
    function clearSettings() {
        for (const id of [user.id, user.id + 1])
            localStorage.removeItem('league-os.dashboard.v1.' + id);
    }

    beforeEach(() => {
        clearSettings();
        TestBed.configureTestingModule({
            imports: [DashboardPageComponent],
            providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
        });
        http = TestBed.inject(HttpTestingController);
        session = TestBed.inject(SessionStore);
    });

    afterEach(() => {
        clearSettings();
        http.verify();
    });

    it('does not grant a playing captain team management or officiating access', () => {
        start({ ...user, roles: ['captain'], captainTeamIds: [7] });
        expect(pins()[0]).toBe('/matches');
        expect(routes()).not.toContain('/dashboard/match-registrations');
        expect(routes()).not.toContain('/dashboard/match-service');
        expect(routes()).toContain('/dashboard/my-teams');
    });

    it('only exposes site appearance to global administrators', () => {
        start(user);
        const link = '/dashboard/site-appearance';
        expect(routes()).not.toContain(link);
        session.user.set(admin);
        expect(routes()).not.toContain(link);
        for (const role of ['admin', 'super_admin']) {
            session.user.set({ ...user, roles: [role] });
            expect(routes()).toContain(link);
        }
    });

    it('keeps global admin tools independent from community permissions', () => {
        start({ ...user, roles: ['admin'] }, true);
        expect(routes()).toContain('/dashboard/editing-protocol');
        expect(routes()).not.toContain('/dashboard/new-news');
        expect(routes()).not.toContain('/dashboard/tournaments/new');
        expect(routes()).not.toContain('/admin/referees');
        session.user.set(admin);
        expect(routes()).toContain('/dashboard/tournaments/new');
        expect(routes()).toContain('/dashboard/new-news');
        expect(routes()).not.toContain('/dashboard/editing-protocol');
    });

    it('hides disabled tournament tools and drops stale favorites and visits when permissions change', () => {
        start(admin);
        expect(routes()).not.toContain('/dashboard/playoff-launch');
        expect(routes()).not.toContain('/dashboard/tournaments/new');
        page.preferences.update({
            favorites: {
                Лига: ['/dashboard/calendar', '/dashboard/playoff-launch', '/missing'],
            },
            visits: [
                { route: '/dashboard/calendar', at: 10 },
                { route: '/missing', at: 11 },
            ],
        });
        expect(pins()).toEqual(['/dashboard/calendar']);
        expect(page.history().length).toBe(1);
        session.user.set({ ...user, roles: ['admin'] });
        expect(page.history()).toEqual([]);
        expect(pins()).not.toContain('/dashboard/calendar');
    });

    it('keeps favorite order separate by mode and account', () => {
        const dual: User = {
            ...user,
            roles: ['referee'],
            teamAccess: [
                {
                    role: 'manager',
                    teamId: 1,
                    teamName: 'FIRE',
                    communityId: 1,
                    permissions: ['team.matchRoster.edit'],
                },
            ],
        };
        start(dual);
        expect(pins()[0]).toBe('/dashboard/match-service');
        page.preferences.update({ mode: 'Команда' });
        expect(pins()[0]).toBe('/dashboard/match-registrations');
        const dialog = fixture.nativeElement.querySelector('dialog');
        page.customize(dialog);
        page.toggle('/dashboard/match-registrations');
        page.toggle('/players');
        page.save(dialog);
        expect(pins()).toEqual([
            '/dashboard/my-teams',
            '/dashboard/tournament-applications',
            '/matches',
            '/players',
        ]);
        session.user.set({ ...dual, id: user.id + 1 });
        expect(pins()[0]).toBe('/dashboard/match-service');
        session.user.set(dual);
        expect(pins()[0]).toBe('/dashboard/my-teams');
    });

    it('searches published teams and matches on demand without exposing restricted actions', () => {
        start(user);
        const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
        const search = (s: string) => {
            input.value = s;
            input.dispatchEvent(new Event('input'));
            fixture.detectChanges();
        };
        search('АРМАН');
        http.expectOne(environment.apiUrl + '/teams').flush([{ id: 9, name: 'Арман' }]);
        http.expectOne(environment.apiUrl + '/matches/active-community').flush([
            {
                id: 30,
                homeTeam: { name: 'Дизель' },
                awayTeam: { name: 'Арман' },
                matchDateTime: '2026-12-13T10:30:00',
            },
        ]);
        fixture.detectChanges();
        expect(
            fixture.nativeElement.querySelector('.dropdown a[href="/team/9"]'),
        ).toBeTruthy();
        expect(
            fixture.nativeElement.querySelector('.dropdown a[href="/matches/30/protocol"]'),
        ).toBeTruthy();
        search('подписанных протоколов');
        expect(fixture.nativeElement.querySelectorAll('.dropdown a').length).toBe(0);
    });

    it('keeps permitted actions searchable when a public feed fails', () => {
        start({ ...user, roles: ['referee'] });
        const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
        input.value = 'счет';
        input.dispatchEvent(new Event('input'));
        http.expectOne(environment.apiUrl + '/teams').flush([], {
            status: 503,
            statusText: 'Offline',
        });
        http.expectOne(environment.apiUrl + '/matches/active-community').flush([]);
        fixture.detectChanges();
        const dropdown = fixture.nativeElement.querySelector('.dropdown');
        expect(dropdown.querySelector('a[href="/dashboard/match-results"]')).toBeTruthy();
        expect(dropdown.querySelector('a[href="/dashboard/editing-protocol"]')).toBeNull();
        expect(dropdown.textContent).toContain('Повторить');
    });
});
