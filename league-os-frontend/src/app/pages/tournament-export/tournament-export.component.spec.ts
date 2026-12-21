import { provideHttpClient } from '@angular/common/http';
import {
    HttpTestingController,
    provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TournamentExportComponent } from './tournament-export.component';

describe('TournamentExportComponent', () => {
    let http: HttpTestingController;
    let page: TournamentExportComponent;
    const edition = {
        id: 6,
        seasonId: 1,
        competitionId: 1,
        finished: true,
        filename: 'report.xlsx',
        name: 'Летняя лига',
    };
    const other = { ...edition, id: 8, seasonId: 2, finished: false };
    const request = (path: string) =>
        http.expectOne((r) => r.url.endsWith('/tournaments/' + path));
    beforeEach(() => {
        TestBed.configureTestingModule({
            imports: [TournamentExportComponent],
            providers: [
                provideRouter([]),
                provideHttpClient(),
                provideHttpClientTesting(),
            ],
        });
        http = TestBed.inject(HttpTestingController);
        const fixture = TestBed.createComponent(TournamentExportComponent);
        page = fixture.componentInstance;
        request('export/available').flush([edition, other]);
        fixture.detectChanges();
    });
    afterEach(() => http.verify());

    it('cancels the previous preview and waits for the selected season', () => {
        const pending = request('6/export/preview');
        page.change('seasonId', '2');
        expect(pending.cancelled).toBeTrue();
        expect(page.ready()).toBeFalse();
        request('8/export/preview').flush(other);
        expect(page.preview()?.id).toBe(8);
        expect(page.ready()).toBeTrue();
    });
    it('sends only selected sections and prevents empty or duplicate downloads', () => {
        request('6/export/preview').flush(edition);
        page.toggleAll();
        expect(page.ready()).toBeFalse();
        page.download();
        page.toggle('teams');
        page.download();
        page.download();
        const post = request('6/export');
        expect(post.request.method).toBe('POST');
        expect(post.request.body).toEqual({ sections: ['teams'] });
        expect(post.request.responseType).toBe('blob');
        const click = spyOn(HTMLAnchorElement.prototype, 'click');
        post.flush(new Blob(['test']));
        expect(click).toHaveBeenCalledTimes(1);
        expect(page.success()).toBeTruthy();
        expect(page.ready()).toBeTrue();
    });
    it('keeps selection on download errors and clears stale notices', () => {
        request('6/export/preview').flush(edition);
        page.choose(['summary', 'matches']);
        page.download();
        request('6/export').flush(new Blob(), {
            status: 403,
            statusText: 'Forbidden',
        });
        expect(page.failure()).toContain('Нет доступа');
        expect(page.chosen()).toEqual(['summary', 'matches']);
        page.toggle('players');
        expect(page.failure()).toBe('');
    });
});
