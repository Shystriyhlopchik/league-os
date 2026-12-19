import { MatchRegistrationPlayer } from '../../../entities/match-service/model/match-service.types';
import {
    PlayerCard,
    PlayerCardPosition,
} from '../../../entities/player-card/model/player-card.types';
import { cardTier } from '../../../entities/player-card/model/card-tier';

const positions: Record<string, PlayerCardPosition> = {
    goalkeeper: 'GK',
    defender: 'DF',
    winger: 'MF',
    midfielder: 'MF',
    forward: 'FW',
};
const names: Record<PlayerCardPosition, string> = {
    GK: 'Вратарь',
    DF: 'Защитник',
    MF: 'Полузащитник',
    FW: 'Нападающий',
    '—': 'Амплуа не указано',
};
const discipline = {
    four_yellows_suspension: 'Дисквалификация · 4 жёлтые карточки',
    red_card_suspension: 'Дисквалификация · красная карточка',
    second_yellow_suspension: 'Дисквалификация · вторая жёлтая карточка',
    three_yellows: 'Предупреждение · 3 жёлтые карточки',
    none: '',
};

export function searchKey(value: string) {
    return value.toLowerCase().replace(/ё/g, 'е').replace(/№/g, '').trim();
}

export function rosterPlayer(
    player: MatchRegistrationPlayer,
    card?: PlayerCard,
) {
    const position =
        card?.position && card.position !== '—'
            ? card.position
            : (positions[player.position ?? ''] ?? '—');
    const ovr = card?.ratings.ovr ?? null;
    const photo = card?.photoUrl || player.photoUrl;
    const name = [player.firstName, player.lastName].filter(Boolean).join(' ');
    const blocked = player.eligibilityStatus === 'not_allowed';
    return {
        id: player.teamPlayerId,
        name,
        position,
        ovr,
        blocked,
        positionName:
            card?.position === position ? card.positionName : names[position],
        tier: ovr === null ? 'none' : cardTier(ovr),
        number: player.shirtNumber ?? card?.shirtNumber,
        captain: player.isCaptain,
        photo:
            photo && !/^(?:https?:\/\/|\/)/i.test(photo) ? '/' + photo : photo,
        initials: (player.firstName?.[0] ?? '') + (player.lastName?.[0] ?? ''),
        warning:
            discipline[player.eligibilityReason] ||
            (blocked ? 'Не допущен к матчу' : ''),
        search: searchKey(
            [name, player.middleName, player.shirtNumber ?? card?.shirtNumber]
                .filter((v) => v != null)
                .join(' '),
        ),
    };
}

export type RosterPlayer = ReturnType<typeof rosterPlayer>;
