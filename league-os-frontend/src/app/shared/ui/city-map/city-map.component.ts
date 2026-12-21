import { DOCUMENT } from '@angular/common';
import {
    afterNextRender,
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    effect,
    ElementRef,
    inject,
    input,
    output,
    signal,
    viewChild,
} from '@angular/core';
import type { Map as LibreMap, Marker, Popup } from 'maplibre-gl';
import { CityMapPoint, groupMapPoints } from './city-map.utils';
import { applyCityMapTheme } from './city-map.theme';

@Component({
    selector: 'app-city-map',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <div
            class="city-map"
            aria-label="Карта Чебоксар"
            [attr.aria-busy]="!ready() && !failed()"
            [attr.data-map-ready]="ready()"
            #surface
        ></div>
        @if (ready()) {
            <div class="map-toolbar">
                <button type="button" (click)="showAll()">
                    {{
                        editable()
                            ? 'Показать точку'
                            : points().length
                              ? 'Показать все команды'
                              : 'Весь город'
                    }}
                </button>
            </div>
        } @else if (failed() && !editable()) {
            <img
                class="fallback"
                src="/images/maps/map_cheb_transparent.png"
                alt="Карта районов Чебоксар"
            />
        }
        @if (message()) {
            <div class="map-message" role="status">
                {{ message() }}
                @if (failed()) {
                    <button type="button" (click)="retry()">
                        Повторить загрузку карты
                    </button>
                }
            </div>
        }
        <p class="map-help" [class.pending]="!ready()">
            {{
                editable()
                    ? 'Нажмите на карту, чтобы выбрать публичную точку. Изменения нужно сохранить.'
                    : 'Масштаб: кнопки +/− или Ctrl + прокрутка. На телефоне перемещайте карту двумя пальцами.'
            }}
        </p>
    `,
    styles: `
        :host {
            display: block;
            position: relative;
            min-width: 0;
            background: #172021;
            border: 1px solid var(--brand-border);
        }
        .city-map {
            height: var(--city-map-height, 560px);
            width: 100%;
        }
        .fallback {
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            object-fit: cover;
            filter: hue-rotate(70deg) saturate(1.35) brightness(1.3);
        }
        .pending {
            visibility: hidden;
        }
        .map-toolbar {
            position: absolute;
            top: 14px;
            left: 14px;
            z-index: 2;
        }
        button {
            font: 700 12px var(--brand-body-font);
            min-height: 44px;
            border-radius: 6px;
            padding: 8px 12px;
            color: var(--brand-concrete);
            background: #151919ed;
            border: 1px solid #6c7d72;
            cursor: pointer;
        }
        button:hover {
            border-color: var(--brand-accent);
        }
        .map-message {
            position: absolute;
            left: 12px;
            right: 12px;
            bottom: 55px;
            z-index: 2;
            background: #151919ed;
            padding: 12px;
            border-radius: 8px;
            font-size: 12px;
            color: var(--brand-concrete);
            display: flex;
            gap: 12px;
            align-items: center;
            flex-wrap: wrap;
        }
        .map-help {
            margin: 0;
            padding: 10px 12px;
            min-height: 35px;
            font-size: 12px;
            line-height: 1.6;
            color: var(--brand-muted);
        }
        @media (max-width: 900px) {
            .city-map {
                height: 380px;
            }
        }
        @media (max-width: 400px) {
            .city-map {
                height: 340px;
            }
        }
    `,
})
export class CityMapComponent {
    readonly points = input<CityMapPoint[]>([]);
    readonly selectedId = input<number | null>(null);
    readonly editable = input(false);
    readonly pointPicked = output<{ longitude: number; latitude: number }>();
    readonly selected = output<number>();
    readonly ready = signal(false);
    readonly failed = signal(false);
    readonly message = signal('Загружаем карту Чебоксар…');
    private readonly surface =
        viewChild.required<ElementRef<HTMLDivElement>>('surface');
    private readonly document = inject(DOCUMENT);
    private map?: LibreMap;
    private library?: typeof import('maplibre-gl');
    private markers: Marker[] = [];
    private popup?: Popup;
    private resize?: ResizeObserver;
    private intersection?: IntersectionObserver;
    private destroyed = false;
    private starting = false;
    private timeout?: ReturnType<typeof setTimeout>;
    private lastSelection: number | null = null;

    constructor() {
        inject(DestroyRef).onDestroy(() => {
            this.destroyed = true;
            clearTimeout(this.timeout);
            this.intersection?.disconnect();
            this.resize?.disconnect();
            this.map?.remove();
        });
        afterNextRender(() => {
            if (typeof IntersectionObserver === 'undefined') {
                void this.start();
                return;
            }
            this.intersection = new IntersectionObserver(
                (entries) => {
                    if (entries.some((e) => e.isIntersecting)) {
                        this.intersection?.disconnect();
                        void this.start();
                    }
                },
                { rootMargin: '200px' },
            );
            this.intersection.observe(this.surface().nativeElement);
        });
        effect(() => {
            const points = this.points(),
                id = this.selectedId();
            if (!this.ready() || !this.map) return;
            this.drawMarkers();
            if (id !== this.lastSelection) {
                const point = points.find((p) => p.id === id);
                if (point)
                    this.map.easeTo({
                        center: [point.longitude, point.latitude],
                        zoom: Math.max(this.map.getZoom(), 13),
                        duration: this.reducedMotion() ? 0 : 450,
                    });
                this.lastSelection = id;
            }
        });
    }
    private reducedMotion() {
        return (
            this.document.defaultView?.matchMedia(
                '(prefers-reduced-motion: reduce)',
            ).matches ?? false
        );
    }
    private async start() {
        if (this.starting || this.destroyed) return;
        this.starting = true;
        this.failed.set(false);
        this.message.set('Загружаем карту Чебоксар…');
        try {
            const lib = await import('maplibre-gl');
            if (this.destroyed) return;
            this.library = lib;
            lib.setWorkerUrl(
                new URL(
                    `maps/vendor/maplibre-gl-worker.mjs?v=${lib.getVersion()}`,
                    this.document.baseURI,
                ).href,
            );
            if (!this.document.getElementById('league-map-css')) {
                const link = this.document.createElement('link');
                link.id = 'league-map-css';
                link.rel = 'stylesheet';
                link.href = new URL(
                    `maps/vendor/maplibre-gl.css?v=${lib.getVersion()}`,
                    this.document.baseURI,
                ).href;
                link.addEventListener('error', () => link.remove());
                this.document.head.appendChild(link);
            }
            const map = new lib.Map({
                container: this.surface().nativeElement,
                style: 'https://tiles.openfreemap.org/styles/dark',
                center: [47.24, 56.12],
                zoom: 10.8,
                minZoom: 8,
                maxZoom: 18,
                cooperativeGestures: true,
                dragRotate: false,
                pitchWithRotate: false,
                attributionControl: { compact: true },
                locale: {
                    'NavigationControl.ZoomIn': 'Приблизить',
                    'NavigationControl.ZoomOut': 'Отдалить',
                    'CooperativeGesturesHandler.WindowsHelpText':
                        'Используйте Ctrl + прокрутку для масштаба',
                    'CooperativeGesturesHandler.MobileHelpText':
                        'Перемещайте карту двумя пальцами',
                },
            });
            this.map = map;
            map.touchZoomRotate.disableRotation();
            map.addControl(
                new lib.NavigationControl({ showCompass: false }),
                'top-right',
            );
            this.resize = new ResizeObserver(() => {
                map.resize();
                if (!this.ready()) return;
                const selected = this.points().find(
                    (p) => p.id === this.selectedId(),
                );
                if (selected)
                    map.jumpTo({
                        center: [selected.longitude, selected.latitude],
                    });
                else this.showAll();
            });
            this.resize.observe(this.surface().nativeElement);
            this.timeout = setTimeout(() => {
                if (!this.ready()) {
                    this.failed.set(true);
                    this.message.set(
                        'Карта не загрузилась. Попробуйте ещё раз.',
                    );
                }
            }, 15000);
            map.on('load', () => {
                if (this.destroyed) return;
                applyCityMapTheme(map);
                clearTimeout(this.timeout);
                this.lastSelection = this.editable() ? this.selectedId() : null;
                this.ready.set(true);
                this.failed.set(false);
                this.message.set('');
                this.showAll();
                this.drawMarkers();
            });
            map.on('error', () => {
                if (!this.destroyed) {
                    this.failed.set(true);
                    this.message.set(
                        'Не удалось загрузить часть карты. Проверьте соединение или выберите команду из списка.',
                    );
                }
            });
            map.on('moveend', () => this.drawMarkers());
            map.on('click', (event) => {
                if (this.editable())
                    this.pointPicked.emit({
                        longitude: event.lngLat.lng,
                        latitude: event.lngLat.lat,
                    });
            });
        } catch {
            this.failed.set(true);
            this.message.set('Не удалось открыть интерактивную карту.');
        } finally {
            this.starting = false;
        }
    }
    retry() {
        clearTimeout(this.timeout);
        this.ready.set(false);
        this.popup?.remove();
        this.resize?.disconnect();
        this.markers = [];
        this.map?.remove();
        this.map = undefined;
        void this.start();
    }
    showAll() {
        if (!this.map || !this.library) return;
        this.popup?.remove();
        const points = this.points();
        if (!points.length) {
            this.map.easeTo({
                center: [47.24, 56.12],
                zoom: 10.8,
                duration: 0,
            });
            return;
        }
        const bounds = new this.library.LngLatBounds();
        for (const p of points) bounds.extend([p.longitude, p.latitude]);
        this.map.fitBounds(bounds, {
            padding: 70,
            maxZoom: 14,
            duration: this.reducedMotion() ? 0 : 450,
        });
    }
    private drawMarkers() {
        if (!this.map || !this.library || !this.ready()) return;
        const active = this.document.activeElement;
        const focusedLabel = active?.classList.contains('league-map-marker')
            ? active.getAttribute('aria-label')
            : null;
        for (const marker of this.markers) marker.remove();
        this.markers = [];
        const groups = groupMapPoints(this.points(), (p) =>
            this.map!.project([p.longitude, p.latitude]),
        );
        for (const group of groups) {
            const button = this.document.createElement('button');
            button.type = 'button';
            button.className = 'league-map-marker';
            if (group.points.some((p) => p.id === this.selectedId()))
                button.classList.add('league-map-marker--selected');
            const single = group.points.length === 1 ? group.points[0] : null;
            if (single) {
                button.setAttribute(
                    'aria-label',
                    `Показать команду ${single.name}`,
                );
                button.title = single.name;
                button.setAttribute(
                    'aria-pressed',
                    String(single.id === this.selectedId()),
                );
                if (single.id === this.selectedId())
                    button.classList.add('league-map-marker--selected');
                button.textContent = single.name
                    .slice(0, 2)
                    .toLocaleUpperCase('ru');
                if (single.logoUrl) {
                    const image = this.document.createElement('img');
                    image.src = single.logoUrl;
                    image.alt = '';
                    image.addEventListener('error', () => image.remove());
                    button.append(image);
                }
            } else {
                button.textContent = String(group.points.length);
                button.classList.add('league-map-marker--cluster');
                button.setAttribute(
                    'aria-label',
                    `${group.points.length} команд рядом. Показать список`,
                );
            }
            button.addEventListener('click', (event) => {
                event.stopPropagation();
                if (single) {
                    this.selected.emit(single.id);
                    return;
                }
                const list = this.document.createElement('div');
                list.className = 'league-map-cluster-list';
                for (const point of group.points) {
                    const choice = this.document.createElement('button');
                    choice.type = 'button';
                    choice.textContent = point.name;
                    choice.addEventListener('click', () => {
                        this.selected.emit(point.id);
                        this.popup?.remove();
                    });
                    list.append(choice);
                }
                this.popup?.remove();
                this.popup = new this.library!.Popup({
                    closeButton: true,
                    focusAfterOpen: true,
                })
                    .setLngLat([group.longitude, group.latitude])
                    .setDOMContent(list)
                    .addTo(this.map!);
                this.map!.easeTo({
                    center: [group.longitude, group.latitude],
                    zoom: Math.min(this.map!.getZoom() + 1, 18),
                    duration: this.reducedMotion() ? 0 : 350,
                });
            });
            const marker = new this.library.Marker({
                element: button,
                draggable: this.editable(),
            })
                .setLngLat([group.longitude, group.latitude])
                .addTo(this.map);
            if (this.editable())
                marker.on('dragend', () => {
                    const p = marker.getLngLat();
                    this.pointPicked.emit({
                        longitude: p.lng,
                        latitude: p.lat,
                    });
                });
            this.markers.push(marker);
        }
        if (focusedLabel) {
            const match = this.markers
                .map((m) => m.getElement())
                .find((el) => el.getAttribute('aria-label') === focusedLabel);
            (match ?? this.map.getCanvas()).focus({ preventScroll: true });
        }
    }
}
