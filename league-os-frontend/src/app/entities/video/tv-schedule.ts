import type { PublicVideo } from './video.api';

export interface Slot {
    video: PublicVideo;
    start: number;
    mediaStart: number;
    end: number;
}
export function programme(
    items: PublicVideo[],
    now: number,
    count = 6,
): Slot[] {
    const loop = items
        .filter((v) => v.tvOrder != null && v.durationSec && !v.startsAt)
        .sort((a, b) => a.tvOrder! - b.tvOrder! || a.id - b.id);
    const period = loop.reduce((n, v) => n + v.durationSec! * 1000, 0);
    const fixed = items
        .filter((v) => v.startsAt && v.durationSec)
        .map((video) => {
            const start = Date.parse(video.startsAt!);
            return {
                video,
                start,
                mediaStart: start,
                end: start + video.durationSec! * 1000,
            };
        })
        .sort((a, b) => a.start - b.start);
    // A common reference clock keeps viewers in sync. Fixed slots override the loop.
    let cursor = now;
    let index = 0;
    while (index < fixed.length && fixed[index].end <= now) index++;
    const result: Slot[] = [];
    while (result.length < count) {
        const next = fixed[index];
        if (next && (next.start <= cursor || !period)) {
            result.push(next);
            cursor = next.end;
            index++;
            continue;
        }
        if (!period) break;
        let start = cursor - (cursor % period);
        for (const video of loop) {
            const end = start + video.durationSec! * 1000;
            if (end > cursor) {
                cursor = Math.min(end, next?.start ?? Infinity);
                result.push({
                    video,
                    mediaStart: start,
                    start: Math.max(start, fixed[index - 1]?.end ?? 0),
                    end: cursor,
                });
                break;
            }
            start = end;
        }
    }
    return result;
}
export function clock(epoch: number) {
    return new Date(epoch + 10800000).toISOString().slice(11, 19);
}
export function runtime(seconds: number) {
    return (
        Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
    );
}
