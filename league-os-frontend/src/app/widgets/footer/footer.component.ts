import { DOCUMENT } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NewYearTheme } from '../../shared/new-year-theme.service';

@Component({
    selector: 'app-footer',
    imports: [RouterLink],
    templateUrl: './footer.component.html',
    styleUrl: './footer.component.scss',
})
export class FooterComponent {
    private readonly document = inject(DOCUMENT);
    readonly newYear = inject(NewYearTheme);
    readonly year = new Date().getFullYear();

    scrollToTop(): void {
        this.document
            .querySelector<HTMLElement>('app-header a')
            ?.focus({ preventScroll: true });
        this.document.defaultView?.scrollTo(0, 0);
    }
}
