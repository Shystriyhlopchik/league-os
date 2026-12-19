import { groupRosters, RosterRow } from './registration-board';
import { rosterPlayer, searchKey } from './roster-player';
import {
    MatchRegistrationPlayer,
    RegistrationMatch,
} from '../../../entities/match-service/model/match-service.types';
import { PlayerCard } from '../../../entities/player-card/model/player-card.types';

describe('Match registration dashboard', () => {
    const row = (
        id: number,
        teamId: number,
        status: RosterRow['status'],
    ): RosterRow => ({
        match: { id } as RegistrationMatch,
        teamId,
        status,
        team: { id: teamId, name: 'Team' },
        selectedCount: 5,
        reviewComment: null,
    });
    const entries = [
        row(10, 1, 'draft'),
        row(10, 2, 'submitted'),
        row(20, 1, 'new'),
        row(30, 2, 'returned'),
        row(40, 1, 'draft'),
        row(50, 2, 'approved'),
    ];
    it('keeps fixture order at equal priority and groups the two sides', () => {
        const result = groupRosters(entries, 'all');
        expect(result.map((g) => g.match.id)).toEqual([30, 10, 40, 20, 50]);
        expect(result[1].sides.map((r) => r.teamId)).toEqual([1, 2]);
    });
    it('filters individual applications before grouping matches', () => {
        expect(
            groupRosters(entries, 'action')
                .flatMap((g) => g.sides)
                .map((s) => s.status),
        ).toEqual(['returned', 'draft', 'draft', 'new']);
        expect(groupRosters(entries, 'submitted')[0].sides).toEqual([
            entries[1],
        ]);
        expect(groupRosters(entries, 'approved')[0].sides).toEqual([
            entries[5],
        ]);
    });
    const player: MatchRegistrationPlayer = {
        id: 9,
        teamPlayerId: 42,
        firstName: 'Пётр',
        lastName: 'Юдин',
        shirtNumber: 5,
        position: 'winger',
        isCaptain: true,
        yellowCards: 0,
        redCards: 0,
        secondYellowCards: 0,
        eligibilityStatus: 'allowed',
        eligibilityReason: 'none',
        isSelected: false,
    };
    it('uses the tournament profile while keeping the roster link and shirt number', () => {
        const view = rosterPlayer(player, {
            playerId: 9,
            position: 'FW',
            positionName: 'Нападающий',
            ratings: { ovr: 90 },
            photoUrl: 'uploads/test.jpg',
            shirtNumber: 17,
        } as PlayerCard);
        expect(view).toEqual(
            jasmine.objectContaining({
                id: 42,
                number: 5,
                position: 'FW',
                tier: 'elite',
                ovr: 90,
                photo: '/uploads/test.jpg',
            }),
        );
    });
    it('keeps the player selectable without a rating and supports Russian name and shirt search', () => {
        const view = rosterPlayer(player);
        expect(view).toEqual(
            jasmine.objectContaining({
                blocked: false,
                position: 'MF',
                initials: 'ПЮ',
                ovr: null,
                tier: 'none',
            }),
        );
        expect(view.search).toContain(searchKey('Петр'));
        expect(view.search).toContain(searchKey('№ 5'));
    });
});
