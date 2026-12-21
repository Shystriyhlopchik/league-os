import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';

export interface Edition {
    id: number;
    name: string;
    seasonId: number;
    season: string;
    competitionId: number;
    competition: string;
    community: string;
    finished: boolean;
    start: string | null;
    end: string | null;
    filename: string;
}
export interface Preview extends Edition {
    teams: number;
    players: number;
    matches: number;
    official: number;
    goals: number;
    events: number;
}
export const sections = [
    {
        id: 'summary',
        name: 'Обзор',
        hint: 'Период, участники, итоги матчей и карточки',
    },
    {
        id: 'standings',
        name: 'Турнирная таблица',
        hint: 'Места и очки по этапам и группам',
    },
    {
        id: 'teams',
        name: 'Команды',
        hint: 'Участники, число игроков и результаты',
    },
    {
        id: 'rosters',
        name: 'Составы',
        hint: 'ФИО, игровые номера и амплуа по заявкам и протоколам',
    },
    {
        id: 'matches',
        name: 'Матчи',
        hint: 'Календарь, площадки, результаты и плей-офф',
    },
    {
        id: 'players',
        name: 'Статистика игроков',
        hint: 'Матчи, голы и передачи за каждую команду',
    },
    {
        id: 'events',
        name: 'События',
        hint: 'Минуты, авторы голов, ассистенты, замены и карточки',
    },
    {
        id: 'discipline',
        name: 'Дисциплина',
        hint: 'Предупреждения, удаления и дисквалификации',
    },
    {
        id: 'officials',
        name: 'Судьи',
        hint: 'Назначения и карточки в обслуженных матчах',
    },
    {
        id: 'ovr',
        name: 'Рейтинг OVR',
        hint: 'Оценки по позициям на момент выгрузки',
    },
] as const;
export type Section = (typeof sections)[number]['id'];

@Injectable({ providedIn: 'root' })
export class TournamentExportApi {
    private readonly http = inject(HttpClient);
    private readonly url = environment.apiUrl + '/tournaments';
    available() {
        return this.http.get<Edition[]>(this.url + '/export/available');
    }
    preview(id: number) {
        return this.http.get<Preview>(this.url + '/' + id + '/export/preview');
    }
    download(id: number, sections: Section[]) {
        return this.http.post(
            this.url + '/' + id + '/export',
            { sections },
            { responseType: 'blob' },
        );
    }
}
