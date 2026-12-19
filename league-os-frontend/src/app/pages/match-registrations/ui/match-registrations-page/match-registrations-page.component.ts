import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { MatchRegistrationsStore } from '../../model/match-registrations.store';
import {
    BoardFilter,
    fits,
    groupRosters,
    statuses,
} from '../../model/registration-board';
import { RosterProgressComponent } from '../roster-progress/roster-progress.component';

const filters: { id: BoardFilter; label: string }[] = [
    { id: 'all', label: 'Все заявки' },
    { id: 'action', label: 'Нужны действия' },
    { id: 'submitted', label: 'У судьи' },
    { id: 'approved', label: 'Утверждены' },
];
@Component({
    selector: 'app-match-registrations-page',
    imports: [
        DatePipe,
        RouterLink,
        RouterOutlet,
        NgTemplateOutlet,
        RosterProgressComponent,
    ],
    templateUrl: './match-registrations-page.component.html',
    styleUrl: './match-registrations-page.component.scss',
    providers: [MatchRegistrationsStore],
})
export class MatchRegistrationsPageComponent implements OnInit {
    readonly store = inject(MatchRegistrationsStore);
    readonly statuses = statuses;
    readonly statusLabel = (status: keyof typeof statuses) =>
        statuses[status].label;
    readonly filter = signal<BoardFilter>('all');
    readonly teamId = signal(0);
    readonly teams = computed(() => [
        ...new Map(this.store.rows().map((r) => [r.team.id, r.team])).values(),
    ]);
    readonly rows = computed(() =>
        this.store
            .rows()
            .filter((row) => !this.teamId() || row.team.id === this.teamId()),
    );
    readonly filters = computed(() =>
        filters.map((f) => ({
            ...f,
            count: this.rows().filter((row) => fits(row, f.id)).length,
        })),
    );
    readonly groups = computed(() => groupRosters(this.rows(), this.filter()));
    readonly first = computed(() => this.groups()[0]?.sides[0]);

    ngOnInit(): void {
        this.store.loadMatches();
    }
    reset() {
        this.teamId.set(0);
        this.filter.set('all');
    }
}
