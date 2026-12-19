import { ConfirmDialogService } from '../../../shared/ui/notification';
import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { MatchProtocolPageComponent } from '../ui/match-protocol-page/match-protocol-page.component';

export const matchProtocolLeaveGuard: CanDeactivateFn<
    MatchProtocolPageComponent
> = (component, currentRoute, currentState, nextState) => {
    if (component.canLeavePage()) {
        return true;
    }

    return inject(ConfirmDialogService).confirm(
               'Матч ещё не закрыт: протокол не подписан. Вы действительно хотите покинуть страницу?',
               'Покинуть страницу', true,
           );
};
