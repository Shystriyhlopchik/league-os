import {
    MatchServiceTeam,
    RegistrationMatch,
    RegistrationSummary,
} from '../../../entities/match-service/model/match-service.types';

export const statuses = {
    returned: {
        order: 0,
        label: 'На доработке',
        title: 'Судья вернул заявку',
        action: 'Исправить состав',
        help: 'Проверьте замечания судьи.',
    },
    draft: {
        order: 1,
        label: 'Черновик',
        title: 'Нужно отправить',
        action: 'Продолжить',
        help: 'Проверьте состав и передайте его судье.',
    },
    new: {
        order: 2,
        label: 'Не начата',
        title: 'Нужно отправить',
        action: 'Выбрать игроков',
        help: 'Выберите игроков для участия в матче.',
    },
    submitted: {
        order: 3,
        label: 'У судьи',
        title: 'На проверке у судьи',
        action: 'Открыть состав',
        help: 'До утверждения судьёй состав можно менять.',
    },
    approved: {
        order: 4,
        label: 'Утверждена',
        title: 'Состав утверждён',
        action: 'Посмотреть состав',
        help: 'Судья утвердил состав. Доступен только просмотр.',
    },
};
export type BoardFilter = 'all' | 'action' | 'submitted' | 'approved';
export interface RosterRow extends RegistrationSummary {
    team: MatchServiceTeam;
    match: RegistrationMatch;
}
export function fits(row: RosterRow, filter: BoardFilter) {
    return (
        filter === 'all' ||
        (filter === 'action'
            ? row.status !== 'approved' && row.status !== 'submitted'
            : row.status === filter)
    );
}

// The endpoint orders matches by kickoff. Preserve this order within a priority.
export function groupRosters(rows: RosterRow[], filter: BoardFilter) {
    const ordered = rows
        .filter((x) => fits(x, filter))
        .sort((a, b) => statuses[a.status].order - statuses[b.status].order);
    const groups = new Map<
        number,
        { match: RegistrationMatch; sides: RosterRow[] }
    >();
    for (const row of ordered) {
        const { match } = row;
        const group = groups.get(match.id) ?? { match, sides: [] };
        group.sides.push(row);
        groups.set(match.id, group);
    }
    return [...groups.values()];
}
