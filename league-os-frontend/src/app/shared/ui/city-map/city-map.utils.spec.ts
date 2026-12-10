import { CityMapPoint, groupMapPoints } from './city-map.utils';
describe('Geographic marker grouping', () => {
    const point = (id: number, longitude: number): CityMapPoint => ({
        id,
        name: `Команда ${id}`,
        latitude: 56.13,
        longitude,
    });
    const project = (p: CityMapPoint) => ({ x: p.longitude, y: p.latitude });
    it('groups points at the current screen scale without changing the source coordinates', () => {
        const points = [point(1, 10), point(2, 35), point(3, 150)];
        const before = JSON.stringify(points);
        const groups = groupMapPoints(points, project, 50);
        expect(groups.length).toBe(2);
        expect(groups[0].points.map((p) => p.id)).toContain(1);
        expect(JSON.stringify(points)).toBe(before);
    });
    it('handles coincident markers and empty input', () => {
        expect(
            groupMapPoints([point(1, 10), point(2, 10)], project)[0].points
                .length,
        ).toBe(2);
        expect(groupMapPoints([], project)).toEqual([]);
    });
    it('joins connected nearby groups deterministically', () => {
        expect(
            groupMapPoints(
                [point(1, 0), point(2, 90), point(3, 45)],
                project,
                50,
            ).length,
        ).toBe(1);
    });
});
