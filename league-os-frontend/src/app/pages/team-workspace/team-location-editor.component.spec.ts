import { NotificationService } from '../../shared/ui/notification';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { TeamLocationEditorComponent } from './team-location-editor.component';
import { TeamWorkspaceApi } from '../../entities/team/api/team-workspace.api';

describe('Confirmed public team location editor', () => {
    async function setup() {
        const api = jasmine.createSpyObj('TeamWorkspaceApi', ['updateMap']);
        api.updateMap.and.returnValue(
            of({
                team: { id: 2, profileVersion: 4 },
                communityId: 1,
                canManageAccess: true,
            }),
        );
        await TestBed.configureTestingModule({
            imports: [TeamLocationEditorComponent],
            providers: [{ provide: TeamWorkspaceApi, useValue: api }],
        })
            .overrideComponent(TeamLocationEditorComponent, {
                set: { imports: [FormsModule], schemas: [NO_ERRORS_SCHEMA] },
            })
            .compileComponents();
        const fixture = TestBed.createComponent(TeamLocationEditorComponent);
        for (const [name, value] of Object.entries({
            communityId: 1,
            teamId: 2,
            expectedVersion: 3,
            value: null,
        }))
            fixture.componentRef.setInput(name, value);
        fixture.detectChanges();
        await fixture.whenStable();
        return { api, fixture, component: fixture.componentInstance };
    }
    it('does not invent a default team point and requires complete public metadata', async () => {
        const { component } = await setup();
        expect(component.points()).toEqual([]);
        expect(component.hasUnsavedChanges()).toBeFalse();
        expect(component.valid()).toBeFalse();
        component.pick({ latitude: 56.13, longitude: 47.25 });
        expect(component.hasUnsavedChanges()).toBeTrue();
        expect(component.valid()).toBeFalse();
    });
    it('saves an explicitly confirmed location using the current profile version', async () => {
        const { component, api } = await setup();
        component.pick({ latitude: 56.13, longitude: 47.25 });
        component.edit('district', 'Калининский');
        component.edit('label', 'Территория команды');
        const saved = spyOn(component.saved, 'emit');
        await component.save();
        expect(api.updateMap).toHaveBeenCalledOnceWith(
            1,
            2,
            jasmine.objectContaining({
                latitude: 56.13,
                longitude: 47.25,
                kind: 'origin',
            }),
            3,
        );
        expect(saved).toHaveBeenCalled();
        expect(TestBed.inject(NotificationService).visible().at(-1)?.title).toContain('подтверждено');
    });
    it('retains the unsaved point and shows a server error on a stale version', async () => {
        const { component, api } = await setup();
        component.pick({ latitude: 56.13, longitude: 47.25 });
        component.edit('district', 'Калининский');
        component.edit('label', 'Территория команды');
        api.updateMap.and.returnValue(
            throwError(() => ({
                error: { message: 'Карточка изменена в другом окне' },
            })),
        );
        await component.save();
        expect(component.error()).toContain('другом окне');
        expect(component.hasUnsavedChanges()).toBeTrue();
        expect(component.busy()).toBeFalse();
    });
    it('ignores map picks while parent changes are unsaved and rejects unsafe images', async () => {
        const { component, fixture } = await setup();
        fixture.componentRef.setInput('disabled', true);
        component.pick({ latitude: 56.13, longitude: 47.25 });
        expect(component.points()).toEqual([]);
        fixture.componentRef.setInput('disabled', false);
        component.pick({ latitude: 56.13, longitude: 47.25 });
        component.edit('district', 'Район');
        component.edit('label', 'Площадка');
        component.edit('photoUrl', 'javascript:alert(1)');
        expect(component.valid()).toBeFalse();
    });
    it('preserves a map draft when another profile update returns the same saved location', async () => {
        const { component, fixture } = await setup();
        const location = {
            latitude: 56.13,
            longitude: 47.25,
            district: 'Район',
            label: 'Площадка',
            kind: 'origin',
        };
        fixture.componentRef.setInput('value', location);
        fixture.detectChanges();
        await fixture.whenStable();
        component.edit('label', 'Новая площадка');
        fixture.componentRef.setInput('value', { ...location });
        fixture.componentRef.setInput('expectedVersion', 4);
        fixture.detectChanges();
        await fixture.whenStable();
        expect(component.form().label).toBe('Новая площадка');
        expect(component.hasUnsavedChanges()).toBeTrue();
        component.discardDraft();
        expect(component.form().label).toBe('Площадка');
        expect(component.hasUnsavedChanges()).toBeFalse();
    });
});
