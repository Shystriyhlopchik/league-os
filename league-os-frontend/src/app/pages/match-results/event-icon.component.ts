import { Component, input } from '@angular/core';
import { ManualMatchEventType } from '../../entities/match-roster/api/match-roster.api';

export const eventLabels: Record<ManualMatchEventType, string> = {
    goal: 'Гол',
    own_goal: 'Автогол',
    yellow_card: 'Жёлтая карточка',
    second_yellow_card: 'Вторая жёлтая карточка',
    red_card: 'Красная карточка',
    red_ball: 'Красный мяч',
    penalty_goal: 'Гол с пенальти',
    penalty_missed: 'Незабитый пенальти',
};

@Component({
    selector: 'app-event-icon',
    host: { 'aria-hidden': 'true' },
    styles: [
        `
            :host {
                display: inline-flex;
                flex: none;
            }
            svg {
                width: 23px;
                height: 23px;
            }
        `,
    ],
    template: `
        <svg viewBox="0 0 24 24" fill="none">
            @if (kind().endsWith('_card')) {
                @if (kind() === 'second_yellow_card') {
                    <rect
                        x="3"
                        y="2"
                        width="13"
                        height="18"
                        rx="2"
                        fill="#ffce39"
                        transform="rotate(-10 9 11)"
                    />
                }
                <rect
                    [attr.x]="kind() === 'second_yellow_card' ? 9 : 5"
                    y="3"
                    width="14"
                    height="19"
                    rx="2"
                    [attr.fill]="
                        kind() === 'yellow_card' ? '#ffce39' : '#ff6069'
                    "
                    stroke="#202625"
                    stroke-width="1.2"
                    transform="rotate(9 12 12)"
                />
            } @else {
                <circle
                    cx="12"
                    cy="12"
                    r="10.6"
                    [attr.fill]="kind() === 'red_ball' ? '#ff6069' : '#f2f5ee'"
                />
                <path
                    d="M12 7.5 16.3 10.6 14.7 15.6H9.3L7.7 10.6Z M9 2.8 12 5 15 2.8 M2.3 11 5.3 8.8 4.1 5.6 M19.9 5.6 18.7 8.8 21.7 11 M6.2 19.8 6.9 17.8 4 17 M17.8 19.8 17.1 17.8 20 17 M10 22 12 20 14 22"
                    fill="#19201e"
                />
                <path
                    d="M12 4V8 M5 9 8 11 M19 9 16 11 M6 18 10 15 M18 18 14 15 M7 18 12 20 17 18"
                    stroke="#19201e"
                    stroke-width="1.1"
                />
                @if (kind() === 'own_goal' || kind() === 'penalty_missed') {
                    <circle cx="18" cy="17" r="6" fill="#ee515a" />
                    <path d="M15 17h6" stroke="white" stroke-width="2" />
                }
            }
        </svg>
    `,
})
export class EventIconComponent {
    readonly kind = input.required<ManualMatchEventType>();
}
