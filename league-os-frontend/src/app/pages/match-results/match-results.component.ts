import { Component, inject } from '@angular/core';
import { ProtocolListComponent } from '../protocol-list/protocol-list.component';
import { MatchResultsStore } from './match-results.store';

@Component({
    selector: 'app-match-results',
    imports: [ProtocolListComponent],
    template: '<app-protocol-list [store]="store" />',
    providers: [MatchResultsStore],
})
export class MatchResultsComponent {
    readonly store = inject(MatchResultsStore);
}
