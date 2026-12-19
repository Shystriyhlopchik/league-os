import { Component, inject } from '@angular/core';
import { ProtocolListComponent } from '../protocol-list/protocol-list.component';
import { EditingProtocolStore } from './editing-protocol.store';

@Component({
    selector: 'app-editing-protocol-page',
    imports: [ProtocolListComponent],
    templateUrl: './editing-protocol-page.component.html',
    providers: [EditingProtocolStore],
})
export class EditingProtocolPageComponent {
    readonly store = inject(EditingProtocolStore);
}
