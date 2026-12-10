export interface CityMapPoint {
    id: number;
    name: string;
    longitude: number;
    latitude: number;
    logoUrl?: string | null;
}
export interface MapPointGroup {
    points: CityMapPoint[];
    longitude: number;
    latitude: number;
}

/** Small accessible HTML-marker clusters, recomputed at the current screen scale. */
export function groupMapPoints(
    points: CityMapPoint[],
    project: (point: CityMapPoint) => { x: number; y: number },
    radius = 52,
): MapPointGroup[] {
    const groups: {
        points: CityMapPoint[];
        positions: { x: number; y: number }[];
    }[] = [];
    for (const point of points) {
        const position = project(point);
        const touching = groups.filter((group) =>
            group.positions.some(
                (p) => Math.hypot(p.x - position.x, p.y - position.y) < radius,
            ),
        );
        const group = {
            points: [point, ...touching.flatMap((g) => g.points)],
            positions: [position, ...touching.flatMap((g) => g.positions)],
        };
        for (const old of touching) groups.splice(groups.indexOf(old), 1);
        groups.push(group);
    }
    return groups.map((group) => ({
        points: group.points,
        longitude:
            group.points.reduce((sum, p) => sum + p.longitude, 0) /
            group.points.length,
        latitude:
            group.points.reduce((sum, p) => sum + p.latitude, 0) /
            group.points.length,
    }));
}
