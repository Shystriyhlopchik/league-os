export function matchRoundLabel(round: string): string {
    const labels: Record<string, string> = {
        round_of_32: '1/16 финала',
        round_of_16: '1/8 финала',
        quarter_final: 'Четвертьфинал',
        semi_final: 'Полуфинал',
        third_place: 'За 3-е место',
        final: 'Финал',
    };
    const [type, position] = round.split(':');
    if (!labels[type]) return round;
    if (!position || position === 'FINAL' || position === 'THIRD_PLACE')
        return labels[type];
    const tie = /^(?:QF|SF|R16|R32)-(\d+)(?:-L([12]))?$/.exec(position);
    return tie
        ? `${labels[type]} №${tie[1]}${tie[2] ? ' · ' + (tie[2] === '1' ? 'первый матч' : 'ответный матч') : ''}`
        : `${labels[type]} · ${position}`;
}
