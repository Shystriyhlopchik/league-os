import { TestBed } from '@angular/core/testing';
import { DefaultUrlSerializer, NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { TvPlayback } from './tv-playback.service';

describe('Floating TV', () => {
    let events: Subject<NavigationEnd>;
    let tv: TvPlayback;
    const go = (url: string) => events.next(new NavigationEnd(1, url, url));
    beforeEach(() => {
        events = new Subject();
        const serializer = new DefaultUrlSerializer();
        TestBed.configureTestingModule({
            providers: [
                {
                    provide: Router,
                    useValue: {
                        events,
                        parseUrl: (url: string) => serializer.parse(url),
                    },
                },
            ],
        });
        tv = TestBed.inject(TvPlayback);
    });
    afterEach(() => sessionStorage.removeItem('league.tv.dismissed'));

    it('starts on home, keeping sound and playback on public pages', () => {
        go('/news');
        expect(tv.needsProgramme()).toBeFalse();
        go('/?communityId=7');
        expect(tv.visible()).toBeTrue();
        expect(tv.muted()).toBeTrue();
        tv.muted.set(false);
        for (const url of ['/team/1', '/news', '/tv?view=library', '/']) {
            go(url);
            expect(tv.visible()).toBeTrue();
            expect(tv.muted()).toBeFalse();
            expect(tv.communityId()).toBe(7);
        }
    });
    it('suspends playback for private pages and recordings only', () => {
        go('/');
        go('/dashboard/videos');
        expect(tv.needsProgramme()).toBeFalse();
        go('/login');
        expect(tv.visible()).toBeFalse();
        go('/tv?video=5');
        expect(tv.visible()).toBeFalse();
        expect(tv.needsProgramme()).toBeTrue();
        go('/tv?watch=1');
        expect(tv.expanded()).toBeTrue();
        go('/matches');
        expect(tv.visible()).toBeTrue();
        expect(tv.expanded()).toBeFalse();
    });
    it('resumes TV after a recording only if it was previously requested', () => {
        go('/');
        go('/matches/42/protocol');
        const finish = tv.suspendForRecording();
        expect(tv.visible()).toBeFalse();
        finish();
        expect(tv.visible()).toBeTrue();
        tv.close();
        tv.suspendForRecording()();
        expect(tv.visible()).toBeFalse();
    });
    it('respects dismissal until an explicit restart', () => {
        go('/');
        tv.close();
        go('/tv?watch=1');
        expect(tv.visible()).toBeFalse();
        go('/');
        expect(tv.visible()).toBeFalse();
        tv.open();
        expect(tv.visible()).toBeTrue();
        expect(tv.expanded()).toBeTrue();
        expect(tv.muted()).toBeTrue();
    });
});
