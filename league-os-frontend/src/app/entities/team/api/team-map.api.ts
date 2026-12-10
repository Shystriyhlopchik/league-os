import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

export interface TeamMapLocation {
    latitude: number;
    longitude: number;
    district: string;
    label: string;
    kind: 'origin' | 'training';
    photoUrl?: string | null;
}
export interface MapTeam {
    id: number;
    name: string;
    slug: string;
    logoUrl: string | null;
    city: string | null;
    foundedYear: number | null;
    location: TeamMapLocation | null;
}
export interface TeamMapView {
    community: { id: number; name: string };
    teams: MapTeam[];
}
@Injectable({ providedIn: 'root' })
export class TeamMapApi {
    private readonly http = inject(HttpClient);
    load() {
        return this.http.get<TeamMapView>(`${environment.apiUrl}/teams/map`);
    }
}
