import type { StyleSpecification } from 'maplibre-gl';
import { applyCityMapTheme } from './city-map.theme';

describe('Readable geographic map theme', () => {
    it('changes contrast without removing layers, geometry or attribution', () => {
        const style: StyleSpecification = {
            version: 8,
            sources: {},
            layers: [
                { id: 'background', type: 'background' },
                {
                    id: 'water',
                    type: 'fill',
                    source: 'test',
                    'source-layer': 'water',
                },
                {
                    id: 'building',
                    type: 'fill',
                    source: 'test',
                    'source-layer': 'building',
                },
                {
                    id: 'highway_minor',
                    type: 'line',
                    source: 'test',
                    'source-layer': 'transportation',
                },
                {
                    id: 'street_names',
                    type: 'symbol',
                    source: 'test',
                    'source-layer': 'transportation_name',
                    layout: { 'text-field': '{name}' },
                },
                {
                    id: 'road_icons',
                    type: 'symbol',
                    source: 'test',
                    'source-layer': 'transportation',
                    layout: { 'icon-image': 'oneway' },
                },
            ],
        };
        const original = JSON.stringify(style);
        const setPaintProperty = jasmine.createSpy('setPaintProperty');
        applyCityMapTheme({ getStyle: () => style, setPaintProperty });
        expect(setPaintProperty).toHaveBeenCalledWith(
            'street_names',
            'text-color',
            '#adbda9',
        );
        expect(setPaintProperty).toHaveBeenCalledWith(
            'highway_minor',
            'line-color',
            '#3d4c43',
        );
        expect(
            setPaintProperty.calls
                .allArgs()
                .some(([id]) => id === 'road_icons'),
        ).toBeFalse();
        expect(JSON.stringify(style)).toBe(original);
    });
});
