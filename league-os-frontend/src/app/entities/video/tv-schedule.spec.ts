import { programme, clock } from './tv-schedule';
import type { PublicVideo } from './video.api';

describe('TV programme', () => {
    const first = { id: 1, tvOrder: 0, durationSec: 100 } as PublicVideo;
    const second = { id: 2, tvOrder: 1, durationSec: 50 } as PublicVideo;
    const live = {
        id: 3,
        isLive: true,
        startsAt: new Date(25000).toISOString(),
        durationSec: 20,
    } as PublicVideo;
    it('sorts the loop and rolls over at the exact boundary', () => {
        expect(
            programme([second, first], 150000, 3).map((s) => [
                s.video.id,
                s.start,
            ]),
        ).toEqual([
            [1, 150000],
            [2, 250000],
            [1, 300000],
        ]);
    });
    it('interrupts a recording and resumes at its original timecode', () => {
        const items = [first, live];
        expect(
            programme(items, 10000, 3).map((s) => [s.video.id, s.start, s.end]),
        ).toEqual([
            [1, 0, 25000],
            [3, 25000, 45000],
            [1, 45000, 100000],
        ]);
        expect(programme(items, 25000)[0].video.id).toBe(3);
        expect(programme(items, 45000)[0]).toEqual({
            video: first,
            start: 45000,
            mediaStart: 0,
            end: 100000,
        });
    });
    it('does not fill gaps with unprogrammed content', () => {
        const items = [live, { ...first, tvOrder: null }];
        expect(programme(items, 1000).length).toBe(1);
        expect(programme(items, 45000)).toEqual([]);
    });
    it('covers an entire day including midnight and a live interruption', () => {
        const start = Date.parse('2026-12-23T00:00:00+03:00');
        const end = start + 86400000;
        const items = [
            { ...first, durationSec: 2236 },
            { ...second, durationSec: 2062 },
            { ...live, startsAt: new Date(start + 600000).toISOString(), durationSec: 3600 },
        ];
        let t = start;
        for (let i = 0; t < end && i < 100; i++) {
            const [current, next] = programme(items, t, 2);
            expect(current.start).toBeLessThanOrEqual(t);
            expect(current.end).toBeGreaterThan(t);
            expect(current.end).toBe(next.start);
            expect(programme(items, current.end, 1)[0]).toEqual(next);
            t = current.end;
        }
        expect(t).toBeGreaterThanOrEqual(end);
    });
    it('displays time in Moscow', () => expect(clock(0)).toBe('03:00:00'));
});
