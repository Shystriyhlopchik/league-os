import type { Map } from 'maplibre-gl';

/** Preserve the provider's geographic detail and zoom rules; only tune contrast. */
export function applyCityMapTheme(
    map: Pick<Map, 'getStyle' | 'setPaintProperty'>,
) {
    for (const layer of map.getStyle().layers) {
        const source = 'source-layer' in layer ? layer['source-layer'] : '';
        if (layer.type === 'background') {
            map.setPaintProperty(layer.id, 'background-color', '#18201d');
        } else if (layer.type === 'fill') {
            if (source === 'water')
                map.setPaintProperty(layer.id, 'fill-color', '#112f3a');
            if (source === 'building') {
                map.setPaintProperty(layer.id, 'fill-color', '#2a3530');
                map.setPaintProperty(layer.id, 'fill-outline-color', '#48574d');
            }
            if (layer.id === 'landuse_residential')
                map.setPaintProperty(layer.id, 'fill-color', '#2b3830');
            if (layer.id === 'landuse_park' || layer.id === 'landcover_wood')
                map.setPaintProperty(layer.id, 'fill-color', '#263c2d');
        } else if (layer.type === 'line' && source === 'transportation') {
            if (layer.id.startsWith('highway_')) {
                const color = layer.id.includes('casing')
                    ? '#718071'
                    : layer.id.includes('minor') || layer.id.includes('path')
                      ? '#3d4c43'
                      : '#556552';
                map.setPaintProperty(layer.id, 'line-color', color);
            }
        } else if (layer.type === 'symbol' && layer.layout?.['text-field']) {
            if (
                ['place', 'transportation_name', 'water_name'].includes(
                    source || '',
                )
            ) {
                map.setPaintProperty(
                    layer.id,
                    'text-color',
                    source === 'water_name'
                        ? '#95bac6'
                        : source === 'place'
                          ? '#d3ddce'
                          : '#adbda9',
                );
                map.setPaintProperty(layer.id, 'text-halo-color', '#18201d');
                map.setPaintProperty(layer.id, 'text-halo-width', 1.2);
            }
        }
    }
}
