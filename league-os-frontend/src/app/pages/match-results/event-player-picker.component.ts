import { Component, ElementRef, output, viewChild } from '@angular/core';
import {
    MatchRosterPlayer,
    MatchRosterTeam,
} from '../../entities/match-roster/model/match-roster.types';

interface PickerOptions {
    team: MatchRosterTeam;
    players: MatchRosterPlayer[];
    title: string;
    selected?: number;
    exclude?: number;
}

const normalize = (text: string) =>
    text.trim().toLowerCase().replace(/ё/g, 'е').replace(/№/g, '');

@Component({
    selector: 'app-event-player-picker',
    templateUrl: './event-player-picker.component.html',
    styleUrl: './event-player-picker.component.scss',
})
export class EventPlayerPickerComponent {
    private readonly dialog =
        viewChild.required<ElementRef<HTMLDialogElement>>('picker');
    private readonly search =
        viewChild.required<ElementRef<HTMLInputElement>>('search');
    readonly picked = output<MatchRosterPlayer>();
    readonly openRoster = output<number>();
    options?: PickerOptions;
    query = '';

    open(options: PickerOptions): void {
        this.options = options;
        this.query = '';
        this.search().nativeElement.value = '';
        const dialog = this.dialog().nativeElement;
        dialog.showModal();
        // Keep the keyboard closed on phones until the user taps search.
        if (window.matchMedia('(pointer: fine)').matches) {
            this.search().nativeElement.focus();
        }
    }

    get results(): MatchRosterPlayer[] {
        const words = normalize(this.query).split(/\s+/);
        return (this.options?.players ?? []).filter((player) => {
            if (player.id === this.options?.exclude) return false;
            const name = normalize(
                [player.lastName, player.firstName, player.middleName].join(
                    ' ',
                ),
            );
            return words.every((word) =>
                /^\d+$/.test(word)
                    ? String(player.shirtNumber ?? '') === word
                    : name.includes(word),
            );
        });
    }

    choose(player: MatchRosterPlayer): void {
        this.dialog().nativeElement.close();
        this.picked.emit(player);
    }

    chooseOnlyMatch(event: Event): void {
        event.preventDefault();
        const matches = this.results;
        if (matches.length === 1) this.choose(matches[0]);
    }

    photoUrl(url: string): string {
        return /^(https?:\/\/|\/)/i.test(url) ? url : '/' + url;
    }
}
