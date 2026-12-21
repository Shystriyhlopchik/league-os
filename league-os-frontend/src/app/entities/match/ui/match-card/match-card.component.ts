import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatchCardState, MatchCardVm } from '../../model/match-card.vm';
import { matchRoundLabel } from '../../model/match-round-label';

function team(id: number, name: string, logo: string) {
    const words = name.trim().split(/\s+/);
    const initials =
        words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2);
    return {
        name,
        logo: logo && logo !== 'brand/logos/mark_white.svg' ? logo : null,
        initials: initials.toUpperCase(),
        color: [
            '#abe8dc',
            '#ffd184',
            '#b4cfff',
            '#ffb9ac',
            '#c6ed91',
            '#dfc8ff',
        ][id % 6],
    };
}

@Component({
    selector: 'app-match-card',
    imports: [DatePipe, RouterLink],
    templateUrl: './match-card.component.html',
    styleUrl: './match-card.component.scss',
})
export class MatchCardComponent {
    readonly match = input.required<MatchCardVm>();
    readonly state = input.required<MatchCardState>();
    readonly now = input.required<Date>();
    readonly labels = {
        scheduled: 'По расписанию',
        pending: 'Ждём результат',
        live: 'В игре',
        finished: 'Завершён',
        postponed: 'Перенесён',
        cancelled: 'Отменён',
    };
    readonly teams = computed(() => {
        const m = this.match();
        return [
            team(m.homeTeamId, m.homeTeamName, m.homeTeamLogoUrl),
            team(m.awayTeamId, m.awayTeamName, m.awayTeamLogoUrl),
        ];
    });
    readonly round = computed(() => {
        const round = String(this.match().round ?? '').trim();
        return /^\d+$/.test(round) ? 'Тур ' + round : matchRoundLabel(round);
    });
    readonly dateFormat = computed(() => {
        const start = new Date(this.match().matchDateTime);
        const today = this.now();
        const tomorrow = new Date(today);
        tomorrow.setDate(today.getDate() + 1);
        if (start.toDateString() === today.toDateString()) return "'Сегодня'";
        if (start.toDateString() === tomorrow.toDateString()) return "'Завтра'";
        return start.getFullYear() === today.getFullYear()
            ? 'd MMMM'
            : 'd MMM y';
    });
}
