import { DatePipe } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
    output,
    signal,
} from '@angular/core';
import { matchRoundLabel } from '../../model/match-round-label';
import { MatchCardVm } from '../../model/match-card.vm';

@Component({
    selector: 'app-match-schedule-row',
    imports: [DatePipe],
    templateUrl: './match-schedule-row.component.html',
    styleUrl: './match-schedule-row.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatchScheduleRowComponent {
    readonly match = input.required<MatchCardVm>();
    readonly cardClick = output<number>();
    readonly failedLogos = signal<Set<string>>(new Set());
    readonly showScore = computed(() =>
        ['finished', 'live'].includes(this.match().status),
    );
    readonly statusLabel = computed(() =>
        this.match().postponed
            ? 'Новая дата уточняется'
            : {
                  scheduled: 'Начало матча',
                  live: 'Идёт матч',
                  finished: 'Матч окончен',
                  cancelled: 'Отменён',
              }[this.match().status],
    );
    readonly roundLabel = computed(() => matchRoundLabel(this.match().round));

    logoUrl(url: string): string {
        return /(^|\/)brand\/logos\/mark_white\.svg$/.test(url)
            ? '/brand/logos/mark_black.svg'
            : url;
    }

    markLogoFailed(url: string): void {
        this.failedLogos.update((urls) => new Set([...urls, url]));
    }
}
