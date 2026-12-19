import { Component, input, output, signal } from '@angular/core';
import { RosterPlayer } from '../../model/roster-player';

@Component({
    selector: 'app-roster-player',
    templateUrl: './roster-player.component.html',
    styleUrl: './roster-player.component.scss',
})
export class RosterPlayerComponent {
    readonly player = input.required<RosterPlayer>();
    readonly checked = input.required<boolean>();
    readonly disabled = input.required<boolean>();
    readonly toggle = output<boolean>();
    readonly failedPhoto = signal<string | null>(null);
}
