import { DatePipe } from '@angular/common';
import {
    Component,
    computed,
    inject,
    signal,
    DestroyRef,
    ChangeDetectionStrategy,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, Subscription } from 'rxjs';
import {
    Edition,
    Preview,
    Section,
    sections,
    TournamentExportApi,
} from './tournament-export.api';

@Component({
    selector: 'app-tournament-export',
    imports: [RouterLink, DatePipe],
    templateUrl: './tournament-export.component.html',
    styleUrl: './tournament-export.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TournamentExportComponent {
    private readonly api = inject(TournamentExportApi);
    private readonly destroy = inject(DestroyRef);
    private previewRequest?: Subscription;
    readonly editions = signal<Edition[]>([]);
    readonly selected = signal<Edition | null>(null);
    readonly preview = signal<Preview | null>(null);
    readonly loading = signal(true);
    readonly listError = signal(false);
    readonly previewError = signal(false);
    readonly downloading = signal(false);
    readonly failure = signal('');
    readonly success = signal('');
    readonly sections = sections;
    readonly chosen = signal<Section[]>(sections.map((s) => s.id));
    readonly competitions = computed(() => [
        ...new Map(this.editions().map((t) => [t.competitionId, t])).values(),
    ]);
    readonly seasons = computed(() => [
        ...new Map(
            this.editions()
                .filter(
                    (t) => t.competitionId === this.selected()?.competitionId,
                )
                .map((t) => [t.seasonId, t]),
        ).values(),
    ]);
    readonly tournaments = computed(() =>
        this.editions().filter((t) => t.seasonId === this.selected()?.seasonId),
    );
    readonly ready = computed(
        () =>
            !!this.preview() && this.chosen().length > 0 && !this.downloading(),
    );

    constructor() {
        this.load();
    }

    load() {
        this.loading.set(true);
        this.listError.set(false);
        this.api
            .available()
            .pipe(
                takeUntilDestroyed(this.destroy),
                finalize(() => this.loading.set(false)),
            )
            .subscribe({
                next: (list) => {
                    this.editions.set(list);
                    if (list.length) this.select(list[0]);
                },
                error: () => this.listError.set(true),
            });
    }

    change(field: 'competitionId' | 'seasonId' | 'id', value: string) {
        const edition = this.editions().find((t) => t[field] === Number(value));
        if (edition) this.select(edition);
    }

    select(edition: Edition) {
        this.previewRequest?.unsubscribe();
        this.selected.set(edition);
        this.preview.set(null);
        this.previewError.set(false);
        this.clearNotice();
        this.previewRequest = this.api
            .preview(edition.id)
            .pipe(takeUntilDestroyed(this.destroy))
            .subscribe({
                next: (data) => this.preview.set(data),
                error: () => this.previewError.set(true),
            });
    }

    choose(ids: Section[]) {
        this.clearNotice();
        this.chosen.set(ids);
    }
    toggle(id: Section) {
        this.choose(
            this.chosen().includes(id)
                ? this.chosen().filter((s) => s !== id)
                : [...this.chosen(), id],
        );
    }
    toggleAll() {
        this.choose(
            this.chosen().length === sections.length
                ? []
                : sections.map((s) => s.id),
        );
    }
    private clearNotice() {
        this.failure.set('');
        this.success.set('');
    }
    download() {
        const report = this.preview();
        if (!report || !this.ready()) return;
        this.clearNotice();
        this.downloading.set(true);
        this.api
            .download(report.id, this.chosen())
            .pipe(
                takeUntilDestroyed(this.destroy),
                finalize(() => this.downloading.set(false)),
            )
            .subscribe({
                next: (blob) => {
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = report.filename;
                    link.click();
                    setTimeout(() => URL.revokeObjectURL(url), 30000);
                    this.success.set('Файл подготовлен для скачивания.');
                },
                error: (err) =>
                    this.failure.set(
                        err.status === 403
                            ? 'Нет доступа к выгрузке этого турнира.'
                            : 'Не удалось сформировать отчёт. Повторите попытку.',
                    ),
            });
    }
}
