import { Routes } from '@angular/router';
import { MainComponent } from './features/main/main.component';
import { authGuard } from './guards/auth.guard';
import { roleGuard } from './guards/role.guard';
import { matchServiceGuard } from './guards/match-service.guard';
import { UserRole } from './entities/user/model/user-role.type';
import { guestGuard } from './guards/guest.guard';
import { matchProtocolLeaveGuard } from './pages/match-protocol/model/match-protocol-leave.guard';
import { tournamentBuilderFeatureGuard } from './guards/tournament-builder-feature.guard';
import { communityTournamentGuard } from './guards/community-tournament.guard';
import { communityVideoGuard } from './guards/community-video.guard';
import { communityNewsGuard } from './guards/community-news.guard';
import { videosLeaveGuard } from './guards/videos-leave.guard';
import { teamWorkspaceLeaveGuard } from './pages/team-workspace/team-workspace-leave.guard';
import { tournamentApplicationsLeaveGuard } from './pages/tournament-applications/tournament-applications-leave.guard';
import { playerProfileReviewLeaveGuard } from './guards/player-profile-review-leave.guard';
import { calendarManagementLeaveGuard } from './pages/calendar-management/calendar-management-leave.guard';

export const routes: Routes = [
    {
        path: 'dashboard/player-profiles',
        canActivate: [authGuard],
        canDeactivate: [playerProfileReviewLeaveGuard],
        loadComponent: () =>
            import('./pages/player-profile-review/player-profile-review-page.component').then(
                (m) => m.PlayerProfileReviewPageComponent,
            ),
    },
    {
        path: 'dashboard/videos',
        canActivate: [authGuard, communityVideoGuard],
        canDeactivate: [videosLeaveGuard],
        loadComponent: () =>
            import('./pages/videos-management/videos-management.component').then(
                (m) => m.VideosManagementComponent,
            ),
    },
    {
        path: 'dashboard/my-teams',
        canActivate: [authGuard],
        canDeactivate: [teamWorkspaceLeaveGuard],
        loadComponent: () =>
            import('./pages/team-workspace/team-workspace-page.component').then(
                (m) => m.TeamWorkspacePageComponent,
            ),
    },
    {
        path: 'dashboard/tournament-applications',
        canActivate: [authGuard],
        canDeactivate: [tournamentApplicationsLeaveGuard],
        loadComponent: () =>
            import('./pages/tournament-applications/tournament-applications-page.component').then(
                (m) => m.TournamentApplicationsPageComponent,
            ),
    },
    {
        path: '',
        loadComponent: () =>
            import('./pages/home/home.component').then((m) => m.HomeComponent),
    },
    {
        path: 'news',
        loadComponent: () =>
            import('./pages/news-page/news-page.component').then(
                (m) => m.NewsPageComponent,
            ),
    },
    {
        path: 'regulations',
        loadComponent: () =>
            import('./pages/competition-regulations/competition-regulations-page.component').then(
                (m) => m.CompetitionRegulationsPageComponent,
            ),
    },
    {
        path: 'about',
        children: [
            { path: '', pathMatch: 'full', redirectTo: 'philosophy' },
            {
                path: 'philosophy',
                data: { title: 'Философия' },
                loadComponent: () =>
                    import('./pages/about-league/about-league-page.component').then(
                        (m) => m.AboutLeaguePageComponent,
                    ),
            },
            {
                path: 'history',
                data: { title: 'История' },
                loadComponent: () =>
                    import('./pages/about-league/about-league-page.component').then(
                        (m) => m.AboutLeaguePageComponent,
                    ),
            },
        ],
    },
    {
        path: 'team',
        loadComponent: () =>
            import('./pages/team/team.component').then((m) => m.TeamComponent),
    },
    {
        path: 'team/:teamId/players/:playerId',
        loadComponent: () =>
            import('./pages/team-detail/club-player.component').then(
                (m) => m.ClubPlayerComponent,
            ),
    },
    {
        path: 'team/:teamId',
        loadComponent: () =>
            import('./pages/team-detail/team-detail.component').then(
                (m) => m.TeamDetailComponent,
            ),
    },
    {
        path: 'players',
        loadComponent: () =>
            import('./pages/players/players-page.component').then(
                (m) => m.PlayersPageComponent,
            ),
    },
    {
        path: 'champion',
        loadComponent: () =>
            import('./pages/season-champion/season-champion-page.component').then(
                (m) => m.SeasonChampionPageComponent,
            ),
    },
    {
        path: 'news/:slug',
        loadComponent: () =>
            import('./pages/news-detail/news-detail.component').then(
                (m) => m.NewsDetailComponent,
            ),
    },
    {
        path: 'tournaments/:tournamentId',
        loadComponent: () =>
            import('./pages/tournament-public/tournament-public-page.component').then(
                (m) => m.TournamentPublicPageComponent,
            ),
    },
    {
        path: 'login',
        canActivate: [guestGuard],
        loadComponent: () =>
            import('./pages/login/ui/login-page/login-page.component').then(
                (m) => m.LoginPageComponent,
            ),
    },
    {
        path: 'register',
        canActivate: [guestGuard],
        loadComponent: () =>
            import('./pages/register/ui/register-page/register-page.component').then(
                (m) => m.RegisterPageComponent,
            ),
    },
    {
        path: 'tv',
        loadComponent: () => import('./pages/tv/tv.component').then(m=>m.TvComponent),
    },
    {
        path: 'matches',
        loadComponent: () =>
            import('./pages/matches/matches-page.component').then(
                (m) => m.MatchesPageComponent,
            ),
    },
    {
        path: 'forgot-password',
        loadComponent: () =>
            import('./pages/forgot-password/forgot-password-page.component').then(
                (m) => m.ForgotPasswordPageComponent,
            ),
    },
    {
        path: 'reset-password',
        loadComponent: () =>
            import('./pages/reset-password/reset-password-page.component').then(
                (m) => m.ResetPasswordPageComponent,
            ),
    },
    {
        path: 'statistics/players',
        title: 'Индивидуальная статистика — Дворовая лига',
        loadComponent: () =>
            import('./pages/player-statistics/player-statistics.component').then(
                (m) => m.PlayerStatisticsComponent,
            ),
    },
    {
        path: 'statistics',
        loadComponent: () =>
            import('./pages/standings/standings-page.component').then(
                (m) => m.StandingsPageComponent,
            ),
    },
    {
        path: 'ranking',
        loadComponent: () =>
            import('./pages/team-ranking/team-ranking-page.component').then(
                (m) => m.TeamRankingPageComponent,
            ),
    },
    {
        path: 'matches/:matchId/protocol',
        loadComponent: () =>
            import('./pages/match-view-protocol/ui/match-view-protocol-page/match-view-protocol-page.component').then(
                (m) => m.MatchViewProtocolPageComponent,
            ),
    },
    {
        path: 'dashboard',
        canActivate: [authGuard],
        children: [
            {
                path: 'site-appearance',
                canActivate: [roleGuard([UserRole.SuperAdmin, UserRole.Admin])],
                loadComponent: () =>
                    import('./pages/site-appearance/site-appearance.component').then(
                        (m) => m.SiteAppearanceComponent,
                    ),
            },
            {
                path: 'communities',
                loadComponent: () =>
                    import('./pages/community-access/community-access-page.component').then(
                        (m) => m.CommunityAccessPageComponent,
                    ),
            },
            {
                path: '',
                loadComponent: () =>
                    import('./pages/dashboard/ui/dashboard-page/dashboard-page.component').then(
                        (m) => m.DashboardPageComponent,
                    ),
            },
            {
                path: 'match-service',
                canActivate: [matchServiceGuard],
                loadComponent: () =>
                    import('./pages/match-service/ui/match-service-page/match-service-page.component').then(
                        (m) => m.MatchServicePageComponent,
                    ),
            },
            {
                path: 'match-service/:matchId/rosters',
                canActivate: [matchServiceGuard],
                loadComponent: () =>
                    import('./pages/match-roster-check/ui/match-roster-check-page/match-roster-check-page.component').then(
                        (m) => m.MatchRosterCheckPageComponent,
                    ),
            },
            {
                path: 'match-service/:matchId/protocol',
                canActivate: [matchServiceGuard],
                canDeactivate: [matchProtocolLeaveGuard],
                loadComponent: () =>
                    import('./pages/match-protocol/ui/match-protocol-page/match-protocol-page.component').then(
                        (m) => m.MatchProtocolPageComponent,
                    ),
            },
            {
                path: 'team-players',
                canActivate: [authGuard],
                loadComponent: () =>
                    import('./pages/team-players-registration/ui/team-players-registration-page/team-players-registration-page.component').then(
                        (m) => m.TeamPlayersRegistrationPageComponent,
                    ),
            },
            {
                path: 'match-registrations',
                canActivate: [authGuard],
                loadComponent: () =>
                    import('./pages/match-registrations/ui/match-registrations-page/match-registrations-page.component').then(
                        (m) => m.MatchRegistrationsPageComponent,
                    ),
                children: [
                    {
                        path: ':matchId/teams/:teamId',
                        canDeactivate: [(picker: { canLeave(): boolean }) => picker.canLeave()],
                        loadComponent: () =>
                            import('./pages/match-registrations/ui/roster-picker/roster-picker.component').then(
                                (m) => m.RosterPickerComponent,
                            ),
                    },
                ],
            },
            {
                path: 'player-transfers',
                canActivate: [roleGuard([UserRole.SuperAdmin, UserRole.Admin])],
                loadComponent: () =>
                    import('./pages/player-transfers/player-transfers-page.component').then(
                        (m) => m.PlayerTransfersPageComponent,
                    ),
            },
            {
                path: 'match-results',
                canActivate: [matchServiceGuard],
                loadComponent: () =>
                    import('./pages/match-results/match-results.component').then(
                        (m) => m.MatchResultsComponent,
                    ),
            },
            {
                path: 'editing-protocol',
                canActivate: [roleGuard([UserRole.SuperAdmin, UserRole.Admin])],
                loadComponent: () =>
                    import('./pages/editing-protocol/editing-protocol-page.component').then(
                        (m) => m.EditingProtocolPageComponent,
                    ),
            },
            {
                path: 'editing-protocol/:matchId/teams/:teamId',
                canActivate: [roleGuard([UserRole.SuperAdmin, UserRole.Admin])],
                loadComponent: () =>
                    import('./pages/match-registrations/ui/match-registration-detail-page/match-registration-detail-page.component').then(
                        (m) => m.MatchRegistrationDetailPageComponent,
                    ),
            },
            {
                path: 'editing-protocol/:matchId',
                canActivate: [roleGuard([UserRole.SuperAdmin, UserRole.Admin])],
                loadComponent: () =>
                    import('./pages/match-results/match-result-teams.component').then(
                        (m) => m.MatchResultTeamsComponent,
                    ),
            },
            {
                path: 'match-results/:matchId/teams/:teamId',
                canActivate: [matchServiceGuard],
                loadComponent: () =>
                    import('./pages/match-registrations/ui/match-registration-detail-page/match-registration-detail-page.component').then(
                        (m) => m.MatchRegistrationDetailPageComponent,
                    ),
            },
            {
                path: 'match-results/:matchId',
                canActivate: [matchServiceGuard],
                loadComponent: () =>
                    import('./pages/match-results/match-result-teams.component').then(
                        (m) => m.MatchResultTeamsComponent,
                    ),
            },
            {
                path: 'tournaments/new',
                canActivate: [
                    tournamentBuilderFeatureGuard,
                    communityTournamentGuard,
                ],
                loadComponent: () =>
                    import('./pages/tournament-builder/ui/tournament-builder-page.component').then(
                        (m) => m.TournamentBuilderPageComponent,
                    ),
            },
            {
                path: 'tournament-export',
                canActivate: [authGuard],
                loadComponent: () =>
                    import('./pages/tournament-export/tournament-export.component').then(
                        (m) => m.TournamentExportComponent,
                    ),
            },
            {
                path: 'calendar',
                canActivate: [authGuard],
                canDeactivate: [calendarManagementLeaveGuard],
                loadComponent: () =>
                    import('./pages/calendar-management/calendar-management.component').then(
                        (m) => m.CalendarManagementComponent,
                    ),
            },
            {
                path: 'playoff-launch',
                canActivate: [
                    tournamentBuilderFeatureGuard,
                    communityTournamentGuard,
                ],
                loadComponent: () =>
                    import('./pages/playoff-launch/playoff-launch-page.component').then(
                        (m) => m.PlayoffLaunchPageComponent,
                    ),
            },
            {
                path: 'new-news',
                canActivate: [communityNewsGuard],
                loadComponent: () =>
                    import('./pages/news-management/news-management-page.component').then(
                        (m) => m.NewsManagementPageComponent,
                    ),
            },
            {
                path: 'new-news/new',
                canDeactivate: [(page: {canLeave(): boolean}) => page.canLeave()],
                canActivate: [communityNewsGuard],
                loadComponent: () =>
                    import('./pages/news-editor/news-editor-page.component').then(
                        (m) => m.NewsEditorPageComponent,
                    ),
            },
            {
                path: 'new-news/:newsId/edit',
                canDeactivate: [(page: {canLeave(): boolean}) => page.canLeave()],
                canActivate: [communityNewsGuard],
                loadComponent: () =>
                    import('./pages/news-editor/news-editor-page.component').then(
                        (m) => m.NewsEditorPageComponent,
                    ),
            },
            {
                path: 'tournaments/:tournamentId/edit',
                canActivate: [
                    tournamentBuilderFeatureGuard,
                    communityTournamentGuard,
                ],
                loadComponent: () =>
                    import('./pages/tournament-builder/ui/tournament-builder-page.component').then(
                        (m) => m.TournamentBuilderPageComponent,
                    ),
            },
            {
                path: 'team-players/:teamId',
                canActivate: [authGuard],
                loadComponent: () =>
                    import('./pages/team-players-registration/ui/team-players-detail-page/team-players-detail-page.component').then(
                        (m) => m.TeamPlayersDetailPageComponent,
                    ),
            },
        ],
    },
    // {
    //     path: 'admin/referees',
    //     canActivate: [
    //         authGuard,
    //         roleGuard([UserRole.ADMIN]),
    //     ],
    //     loadComponent: () =>
    //         import('./pages/admin-referees/ui/admin-referees-page.component').then(
    //             (m) => m.AdminRefereesPageComponent,
    //         ),
    // },
    //
    // {
    //     path: 'referee/matches',
    //     canActivate: [
    //         authGuard,
    //         roleGuard([UserRole.REFEREE, UserRole.ADMIN]),
    //     ],
    //     loadComponent: () =>
    //         import('./pages/referee-matches/ui/referee-matches-page.component').then(
    //             (m) => m.RefereeMatchesPageComponent,
    //         ),
    // },
    // {
    //     path: '',
    //     component: MainComponent,
    //     data: { breadcrumb: 'Главная' },
    //     children: [
    //         {
    //             path: 'organizers',
    //             loadComponent: () =>
    //                 import('./features/organizers/organizers.component').then(
    //                     (m) => m.OrganizersComponent,
    //                 ),
    //             data: { breadcrumb: 'О лиге - Наш коллектив' },
    //         },
    //         // {
    //         //     path: 'manifest',
    //         //     loadComponent: () =>
    //         //         import('./features/manifest/manifest.component').then(
    //         //             (m) => m.OrganizersComponent,
    //         //         ),
    //         //     data: { breadcrumb: 'О лиге - Наш манифест' },
    //         // },
    //     ],
    // },
];
