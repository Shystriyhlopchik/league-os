import { NewYearTheme } from './shared/new-year-theme.service';
import { NotificationHostComponent } from './shared/ui/notification';
import { Component, inject, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HeaderComponent } from './widgets/header/header.component';
import { MiniTvComponent } from './widgets/videos/mini-tv.component';
import { TvPlayback } from './entities/video/tv-playback.service';
import { FooterComponent } from './widgets/footer/footer.component';
import { SessionStore } from './entities/user/model/session.store';

@Component({
    selector: 'app-root',
    imports: [
        RouterOutlet,
        NotificationHostComponent,
        HeaderComponent,
        MiniTvComponent,
        FooterComponent,
    ],
    templateUrl: './app.component.html',
    styleUrl: './app.component.scss',
})
export class AppComponent implements OnInit {
    readonly tv = inject(TvPlayback);
    private readonly newYear = inject(NewYearTheme);
    private readonly sessionStore = inject(SessionStore);

    ngOnInit(): void {
        this.sessionStore.init();
        this.newYear.startSync();
    }
}
