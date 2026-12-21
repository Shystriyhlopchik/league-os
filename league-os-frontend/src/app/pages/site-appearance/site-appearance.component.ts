import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NewYearTheme } from '../../shared/new-year-theme.service';

@Component({
    selector: 'app-site-appearance',
    imports: [RouterLink],
    templateUrl: './site-appearance.component.html',
    styleUrl: './site-appearance.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteAppearanceComponent {
    readonly theme = inject(NewYearTheme);

    constructor() {
        this.theme.saveError.set('');
        this.theme.refresh();
    }
}
