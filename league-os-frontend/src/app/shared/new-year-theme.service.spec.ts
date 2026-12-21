import { provideHttpClient } from '@angular/common/http';
import {
    HttpTestingController,
    provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { NewYearTheme } from './new-year-theme.service';

describe('NewYearTheme', () => {
    let theme: NewYearTheme;
    let http: HttpTestingController;
    const url = environment.apiUrl + '/site-appearance';

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting()],
        });
        theme = TestBed.inject(NewYearTheme);
        http = TestBed.inject(HttpTestingController);
    });
    afterEach(() => http.verify());

    it('uses the server setting regardless of old personal preferences', () => {
        const storage = spyOn(Storage.prototype, 'getItem').and.returnValue(
            'true',
        );
        theme.refresh();
        http.expectOne(url).flush({ newYear: false });
        expect(theme.enabled()).toBeFalse();
        expect(storage).not.toHaveBeenCalledWith('league-os.new-year');
    });

    it('does not apply an unconfirmed change or a delayed response', () => {
        theme.refresh();
        http.expectOne(url).flush({ newYear: false });
        theme.refresh();
        const stale = http.expectOne(url);
        theme.setEnabled(true);
        theme.setEnabled(true);
        expect(stale.cancelled).toBeTrue();
        expect(theme.enabled()).toBeFalse();
        const write = http.expectOne({ method: 'PUT', url });
        expect(write.request.body).toEqual({ newYear: true });
        write.flush({ newYear: true });
        expect(theme.enabled()).toBeTrue();
        expect(theme.saving()).toBeFalse();
    });

    it('keeps the previous theme if an administrator loses access', () => {
        theme.refresh();
        http.expectOne(url).flush({ newYear: true });
        theme.setEnabled(false);
        http.expectOne(url).flush({}, { status: 403, statusText: 'Forbidden' });
        expect(theme.enabled()).toBeTrue();
        expect(theme.saveError()).toContain('администратора');
    });

    it('refreshes open pages and waits for hidden tabs to become visible', fakeAsync(() => {
        const hidden = spyOnProperty(document, 'hidden', 'get').and.returnValue(
            false,
        );
        theme.startSync();
        http.expectOne(url).flush({ newYear: false });
        tick(30000);
        http.expectOne(url).flush({ newYear: true });
        expect(theme.enabled()).toBeTrue();
        hidden.and.returnValue(true);
        tick(30000);
        http.expectNone(url);
        hidden.and.returnValue(false);
        document.dispatchEvent(new Event('visibilitychange'));
        http.expectOne(url).flush({ newYear: false });
        expect(theme.enabled()).toBeFalse();
        TestBed.resetTestingModule();
    }));
});
