import { ConfirmDialogService, NotificationService } from '../../shared/ui/notification';
import {
    Component,
    computed,
    effect,
    inject,
    input,
    output,
    signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { TeamMapLocation } from '../../entities/team/api/team-map.api';
import {
    TeamProfileView,
    TeamWorkspaceApi,
} from '../../entities/team/api/team-workspace.api';
import { CityMapComponent } from '../../shared/ui/city-map/city-map.component';

interface LocationForm {
    latitude: number | null;
    longitude: number | null;
    district: string;
    label: string;
    kind: 'origin' | 'training';
    photoUrl: string;
}
@Component({
    selector: 'app-team-location-editor',
    imports: [FormsModule, CityMapComponent],
    template: `<section
        class="location-editor"
        aria-labelledby="team-location-title"
    >
        <p class="eyebrow">Только для администратора сообщества</p>
        <h2 id="team-location-title">Команда на карте города</h2>
        <p class="hint">
            Отметьте публичную территорию команды или место тренировок. Не
            указывайте домашние адреса игроков. Точка появится на главной
            странице только после сохранения.
        </p>
        @if (error()) {
            <p role="alert" class="error">{{ error() }}</p>
        }
        @if (disabled()) {
            <p class="hint">Сначала сохраните изменения карточки команды.</p>
        }
        <fieldset [disabled]="disabled() || busy()">
            <app-city-map
                [points]="points()"
                [editable]="!disabled() && !busy()"
                (pointPicked)="pick($event)"
            />
            <div class="fields">
                <label
                    >Широта<input
                        type="number"
                        step="any"
                        min="-85"
                        max="85"
                        [ngModel]="form().latitude"
                        (ngModelChange)="edit('latitude', $event)"
                /></label>
                <label
                    >Долгота<input
                        type="number"
                        step="any"
                        min="-180"
                        max="180"
                        [ngModel]="form().longitude"
                        (ngModelChange)="edit('longitude', $event)"
                /></label>
                <label
                    >Район<input
                        maxlength="100"
                        placeholder="Например, Калининский"
                        [ngModel]="form().district"
                        (ngModelChange)="edit('district', $event)"
                /></label>
                <label
                    >Что обозначает точка<select
                        [ngModel]="form().kind"
                        (ngModelChange)="edit('kind', $event)"
                    >
                        <option value="origin">Территория команды</option>
                        <option value="training">Место тренировок</option>
                    </select></label
                >
                <label class="wide"
                    >Название места<input
                        maxlength="160"
                        placeholder="Район, микрорайон или название площадки"
                        [ngModel]="form().label"
                        (ngModelChange)="edit('label', $event)"
                /></label>
                <label class="wide"
                    >Фотография именно этой команды (ссылка,
                    необязательно)<input
                        placeholder="https://… или /uploads/…"
                        maxlength="1024"
                        [ngModel]="form().photoUrl"
                        (ngModelChange)="edit('photoUrl', $event)"
                /></label>
            </div>
            <p class="hint">
                Координаты также можно ввести вручную, если карта недоступна.
                Без фотографии показывается эмблема команды.
            </p>
            <div class="actions">
                <button
                    type="button"
                    class="primary"
                    [disabled]="!valid() || !hasUnsavedChanges()"
                    (click)="save()"
                >
                    Подтвердить точку на карте
                </button>
                @if (value()) {
                    <button type="button" (click)="remove()">
                        Убрать отметку
                    </button>
                }
            </div>
        </fieldset>
    </section>`,
    styles: `
        .location-editor {
            margin-top: 24px;
            padding-top: 24px;
            border-top: 1px solid var(--brand-border);
        }
        h2 {
            font-size: 23px;
            margin: 0 0 12px;
        }
        .eyebrow {
            font-size: 10px;
            letter-spacing: 0.1em;
            color: var(--brand-accent);
            text-transform: uppercase;
        }
        .hint {
            font-size: 12px;
            line-height: 1.6;
            color: var(--brand-muted);
        }
        fieldset {
            border: 0;
            margin: 0;
            padding: 0;
            min-width: 0;
        }
        .fields {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 16px;
            margin-block: 20px;
        }
        label {
            display: grid;
            gap: 8px;
            font-size: 12px;
        }
        .wide {
            grid-column: 1/-1;
        }
        input,
        select {
            width: 100%;
            min-width: 0;
            box-sizing: border-box;
            min-height: 44px;
            background: #151919;
            color: var(--brand-concrete);
            border: 1px solid var(--brand-border);
            padding: 10px;
            font: inherit;
        }
        .actions {
            display: flex;
            flex-wrap: wrap;
            gap: 12px;
        }
        button {
            min-height: 44px;
            padding: 10px 16px;
            font: 600 12px var(--brand-body-font);
            border: 1px solid var(--brand-border);
            background: transparent;
            color: var(--brand-concrete);
            cursor: pointer;
        }
        button.primary {
            background: var(--brand-accent);
            color: var(--brand-asphalt);
        }
        button:disabled,
        fieldset:disabled {
            opacity: 0.6;
            cursor: default;
        }
        .error {
            color: #ffb4b4;
        }
        .notice {
            color: var(--brand-accent);
        }
        @media (max-width: 500px) {
            .fields {
                grid-template-columns: 1fr;
            }
        }
    `,
})
export class TeamLocationEditorComponent {
    private readonly notifications = inject(NotificationService);
    private readonly confirmation = inject(ConfirmDialogService);
    readonly communityId = input.required<number>();
    readonly teamId = input.required<number>();
    readonly expectedVersion = input.required<number>();
    readonly value = input<TeamMapLocation | null>(null);
    readonly disabled = input(false);
    readonly saved = output<TeamProfileView>();
    readonly busy = signal(false);
    readonly error = signal('');
    readonly form = signal<LocationForm>({
        latitude: null,
        longitude: null,
        district: '',
        label: '',
        kind: 'origin',
        photoUrl: '',
    });
    private readonly savedForm = signal('');
    private readonly api = inject(TeamWorkspaceApi);
    private lastLocationKey = '';
    readonly points = computed(() => {
        const f = this.form();
        return f.latitude !== null &&
            f.longitude !== null &&
            Number.isFinite(f.latitude) &&
            Number.isFinite(f.longitude)
            ? [
                  {
                      id: this.teamId(),
                      name: 'Точка команды',
                      latitude: f.latitude,
                      longitude: f.longitude,
                  },
              ]
            : [];
    });
    readonly valid = computed(() => {
        const f = this.form();
        return (
            f.latitude !== null &&
            f.longitude !== null &&
            Number.isFinite(f.latitude) &&
            Number.isFinite(f.longitude) &&
            Math.abs(f.latitude) <= 85 &&
            Math.abs(f.longitude) <= 180 &&
            f.district.trim().length >= 2 &&
            f.label.trim().length >= 2 &&
            (!f.photoUrl.trim() ||
                /^(https:\/\/[^\s]+|\/uploads\/[^\s]+)$/.test(
                    f.photoUrl.trim(),
                ))
        );
    });
    constructor() {
        effect(() => {
            const key = JSON.stringify([
                this.communityId(),
                this.teamId(),
                this.value(),
            ]);
            if (key === this.lastLocationKey) return;
            this.lastLocationKey = key;
            this.discardDraft();
        });
    }
    discardDraft() {
        const value = this.value();
        const next: LocationForm = {
            latitude: value?.latitude ?? null,
            longitude: value?.longitude ?? null,
            district: value?.district ?? '',
            label: value?.label ?? '',
            kind: value?.kind ?? 'origin',
            photoUrl: value?.photoUrl ?? '',
        };
        this.form.set(next);
        this.savedForm.set(JSON.stringify(next));
    }
    hasUnsavedChanges() {
        return JSON.stringify(this.form()) !== this.savedForm();
    }
    edit<K extends keyof LocationForm>(key: K, value: LocationForm[K]) {
        this.form.update((f) => ({ ...f, [key]: value }));
    }
    pick(point: { latitude: number; longitude: number }) {
        if (this.disabled() || this.busy()) return;
        this.form.update((f) => ({
            ...f,
            latitude: Number(point.latitude.toFixed(6)),
            longitude: Number(point.longitude.toFixed(6)),
        }));
    }
    async save() {
        if (!this.valid() || this.disabled() || this.busy()) return;
        const f = this.form();
        await this.persist({
            latitude: f.latitude!,
            longitude: f.longitude!,
            district: f.district.trim(),
            label: f.label.trim(),
            kind: f.kind,
            photoUrl: f.photoUrl.trim() || null,
        });
    }
    async remove() {
        if (
            this.disabled() ||
            this.busy() ||
            !(await this.confirmation.confirm(
                 'Убрать подтверждённую отметку команды с публичной карты?',
                 'Убрать с карты', true,
             ))
        )
            return;
        await this.persist(null);
    }
    private async persist(location: TeamMapLocation | null) {
        this.busy.set(true);
        this.error.set('');
        try {
            const view = await firstValueFrom(
                this.api.updateMap(
                    this.communityId(),
                    this.teamId(),
                    location,
                    this.expectedVersion(),
                ),
            );
            this.saved.emit(view);
            this.savedForm.set(JSON.stringify(this.form()));
            this.notifications.success(
                location
                    ? 'Местоположение подтверждено и опубликовано на карте'
                    : 'Отметка удалена с карты',
            );
        } catch (e) {
            this.error.set(
                (e as { error?: { message?: string } }).error?.message ||
                    'Не удалось сохранить отметку. Повторите попытку.',
            );
        } finally {
            this.busy.set(false);
        }
    }
}
