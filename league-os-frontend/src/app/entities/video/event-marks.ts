export interface EventMark {
    eventId: number;
    second: number;
}

export function clipStart(second: number) {
    return Math.max(0, second - 5);
}

// Empty fields remove a mark. A zero is a valid mark at the very start.
export function parseVideoTime(value: string): number | null {
    const text = value.trim();
    if (!/^(?:\d{1,5}|\d{1,4}:[0-5]\d|\d{1,2}:[0-5]\d:[0-5]\d)$/.test(text))
        return null;
    const seconds = text
        .split(':')
        .reduce((n, part) => n * 60 + Number(part), 0);
    return seconds < 86400 ? seconds : null;
}
