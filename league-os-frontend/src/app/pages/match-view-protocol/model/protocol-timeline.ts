import { MatchProtocolEvent } from '../../../entities/match/model/match-protocol.types';

const labels: Record<string, string> = {
    goal: 'Гол',
    own_goal: 'Автогол',
    penalty: 'Пенальти',
    penalty_goal: 'Гол с пенальти',
    penalty_missed: 'Пенальти не реализован',
    goal_cancelled: 'Гол отменён',
    red_ball: 'Красный мяч',
    yellow_card: 'Жёлтая карточка',
    red_card: 'Красная карточка',
    second_yellow: 'Вторая жёлтая карточка',
    second_yellow_card: 'Вторая жёлтая карточка',
    substitution: 'Замена',
    match_started: 'Начало матча',
    match_paused: 'Пауза',
    match_resumed: 'Игра возобновлена',
    half_finished: 'Тайм завершён',
    second_half_started: 'Начало второго тайма',
    match_finished: 'Матч завершён',
    protocol_signed: 'Протокол подписан',
};

export function eventTitle(type: string) {
    return labels[type] ?? 'Событие матча';
}

export function eventTime(event: MatchProtocolEvent) {
    if (event.minute == null) return '—';
    return (
        event.minute + (event.addedMinute ? '+' + event.addedMinute : '') + '′'
    );
}

export function eventIcon(type: string) {
    switch (type) {
        case 'yellow_card':
            return 'yellow';
        case 'red_card':
            return 'red';
        case 'second_yellow':
        case 'second_yellow_card':
            return 'double';
        case 'goal':
        case 'penalty_goal':
        case 'penalty':
            return 'ball';
        case 'own_goal':
        case 'red_ball':
            return 'red-ball';
        case 'penalty_missed':
        case 'goal_cancelled':
            return 'miss';
        case 'substitution':
            return 'switch';
        case 'match_started':
        case 'match_resumed':
        case 'second_half_started':
            return 'play';
        case 'match_paused':
        case 'half_finished':
            return 'pause';
        case 'match_finished':
            return 'finish';
        default:
            return 'other';
    }
}

export interface Moment {
    id: number;
    away: boolean;
    time: string;
    percent: number;
    events: MatchProtocolEvent[];
}

export function protocolTimeline(
    events: MatchProtocolEvent[],
    awayId: number,
    duration = 60,
) {
    const end = events.find((e) => e.type === 'match_finished')?.minute;
    const length = Math.max(
        end || duration || 60,
        ...events.map((e) => e.minute ?? 0),
    );
    const groups = new Map<string, Moment>();
    for (const event of events) {
        if (event.minute == null) continue;
        const away = event.team?.id === awayId;
        const time = eventTime(event);
        const key = [time, event.team?.id, event.half].join('/');
        const group = groups.get(key);
        if (group) group.events.push(event);
        else
            groups.set(key, {
                id: event.id,
                time,
                away,
                events: [event],
                percent: (100 * Math.max(0, event.minute)) / length,
            });
    }
    const moments = [...groups.values()].sort((a, b) => a.percent - b.percent);
    const divisions = Math.min(4, length);
    const ticks = Array.from({ length: divisions + 1 }, (_, i) =>
        Math.round((i * length) / divisions),
    );
    return { moments, ticks, length };
}

// Keep the stem at its precise minute. Only the marker's vertical lane changes.
export function arrangeMarkers(moments: Moment[], width: number) {
    const above: number[] = [],
        below: number[] = [];
    const markers = moments.map((moment) => {
        const lanes = moment.away ? below : above;
        const offset = (width * moment.percent) / 100;
        let lane = lanes.findIndex((previous) => offset - previous >= 48);
        if (lane === -1) lane = lanes.length;
        lanes[lane] = offset;
        return { ...moment, lane };
    });
    return { markers, above: above.length, below: below.length };
}
