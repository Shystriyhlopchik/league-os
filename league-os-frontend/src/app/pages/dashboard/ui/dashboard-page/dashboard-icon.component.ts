import { Component, input } from '@angular/core';

const paths: Record<string, string> = {
    search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
    arrow: 'M5 19 19 5M6 5h13v13',
    next: 'm9 6 6 6-6 6',
    close: 'M6 6l12 12M6 18 18 6',
    settings:
        'M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM18 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
    download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
    calendar:
        'M7 3v4m10-4v4M3 10h18M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM8 14h.1m4 0h.1m4 0h.1M8 17.5h.1m4 0h.1',
    clipboard: 'M9 5H6Q4 5 4 7v13q0 2 2 2h12q2 0 2-2V7q0-2-2-2h-3M9 3h6v4H9ZM8 14l3 3 5-6',
    timer: 'M20 14a8 8 0 1 0-16 0 8 8 0 1 0 16 0ZM12 14l3-4M10 2h4M12 2v4m6 2 2-2',
    edit: 'M12 4H5q-2 0-2 2v13q0 2 2 2h13q2 0 2-2v-7M10 11 19 2l3 3-9 9-4 1Z',
    users: 'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 21v-2q0-4 4-4h8q4 0 4 4v2M17 4q6 4 0 8m2 3q3 1 3 5',
    profile:
        'M3 4h18v16H3ZM12 10a2.5 2.5 0 1 0-5 0 2.5 2.5 0 1 0 5 0ZM6 17q3.5-6 7 0m3-8h2m-2 4h2',
    transfer: 'M3 7h18l-4-4M21 17H3l4 4',
    video: 'M3 5h12v14H3ZM15 10l6-4v12l-6-4',
    trophy: 'M7 3h10v7a5 5 0 0 1-10 0ZM7 5H2q0 7 6 7m9-7h5q0 7-6 7m-4 3v6m-5 0h10',
    list: 'M4 6h.1M8 6h12M4 12h.1M8 12h12M4 18h.1M8 18h12',
    network: 'M9 2h6v6H9ZM2 16h6v6H2Zm14 0h6v6h-6ZM12 8v4M5 16v-4h14v4',
    bracket: 'M3 3h5v6H3m0 6h5v6H3M8 6h6v12H8m6-6h7',
    score: 'M2 5h20v14H2ZM12 5v14M6 10l1-1v6m10-6v6',
    logout: 'M11 3H4v18h7M9 12h13m-5-5 5 5-5 5',
};

@Component({
    selector: 'app-dashboard-icon',
    template: `<svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
    >
        <path [attr.d]="paths[name()]" />
    </svg>`,
    styles: ':host, svg { display: block; width: 1em; height: 1em; flex: none; }',
})
export class DashboardIconComponent {
    readonly name = input.required<string>();
    readonly paths = paths;
}
