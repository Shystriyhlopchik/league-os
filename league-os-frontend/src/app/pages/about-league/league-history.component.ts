import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
    selector: 'app-league-history',
    imports: [RouterLink],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './league-history.component.html',
    styleUrl: './league-history.component.scss',
})
export class LeagueHistoryComponent {}
