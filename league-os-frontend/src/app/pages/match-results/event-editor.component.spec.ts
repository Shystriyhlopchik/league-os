import { TestBed } from '@angular/core/testing';
import { EventEditorComponent } from './event-editor.component';

describe('Manual event editor', () => {
    function setup(locked = false) {
        const fixture = TestBed.createComponent(EventEditorComponent);
        const editor = fixture.componentInstance;
        if (locked) {
            fixture.componentRef.setInput('correction', true);
            fixture.componentRef.setInput('scoreLocked', true);
        }
        const root = fixture.nativeElement as HTMLElement;
        const home = { id: 1, name: 'Маяк', rosterApproved: true };
        const away = { id: 2, name: 'Олимп', rosterApproved: true };
        fixture.componentRef.setInput('data', {
            match: { homeTeam: home, awayTeam: away },
            homeRoster: [
                {
                    id: 7,
                    lastName: 'Киселёв',
                    firstName: 'Иван',
                    shirtNumber: 1,
                },
                {
                    id: 8,
                    lastName: 'Соколов',
                    firstName: 'Илья',
                    shirtNumber: 10,
                },
            ],
            awayRoster: [
                { id: 9, lastName: 'Петров', firstName: 'Ян', shirtNumber: 2 },
            ],
        });
        fixture.componentRef.setInput('latest', { half: 2, minute: 25 });
        const saved = jasmine.createSpy();
        editor.save.subscribe(saved);
        fixture.detectChanges();
        const click = (selector: string) => {
            root.querySelector<HTMLButtonElement>(selector)!.click();
            fixture.detectChanges();
        };
        const search = (text: string) => {
            const field =
                root.querySelector<HTMLInputElement>('input[type=search]')!;
            field.value = text;
            field.dispatchEvent(new Event('input'));
            fixture.detectChanges();
        };
        return { fixture, editor, root, saved, click, search };
    }

    it('uses the last time, increments with a tap, and validates minutes and participants', () => {
        const { editor, click, saved } = setup();
        expect(editor.half).toBe(2);
        click('[aria-label="На минуту позже"]');
        expect(editor.minute).toBe(26);
        for (const minute of [null, 201, -1, 0.1]) {
            editor.minute = minute;
            editor.submit();
            expect(editor.error).toContain('от 0 до 200');
        }
        editor.minute = 0;
        editor.submit();
        expect(editor.error).toContain('команду и игрока');
        expect(saved).not.toHaveBeenCalled();
    });

    it('selects by exact shirt number or normalized name and excludes the scorer from assists', () => {
        const { root, click, search, editor, saved } = setup();
        click('.teams button');
        search('№1');
        expect(root.querySelectorAll('.player').length).toBe(1);
        search('киселев иван');
        click('.player');
        click('.assist button');
        expect(root.querySelectorAll('.player').length).toBe(1);
        expect(root.querySelector('.player')!.textContent).toContain('Соколов');
        click('.player');
        editor.submit();
        expect(saved).toHaveBeenCalledOnceWith({
            eventType: 'goal',
            half: 2,
            minute: 25,
            teamId: 1,
            playerId: 7,
            assistPlayerId: 8,
        });
        editor.resetAfterSave();
        expect(editor.player).toBeUndefined();
        expect(editor.assist).toBeUndefined();
        expect(editor.team).toBeUndefined();
        expect(editor.minute).toBe(25);
        expect(editor.half).toBe(2);
    });

    it('keeps the original selection on cancel and drops the assist on team change', () => {
        const { click, editor } = setup();
        click('.teams button');
        click('.player');
        click('.assist button');
        click('.player');
        click('.teams button:last-child');
        click('.close');
        expect(editor.player?.id).toBe(7);
        expect(editor.assist?.id).toBe(8);
        click('.teams button:last-child');
        click('.player');
        expect(editor.team?.id).toBe(2);
        expect(editor.player?.id).toBe(9);
        expect(editor.assist).toBeUndefined();
    });

    it('clears incompatible participants when switching type and prevents submission while saving', () => {
        const { click, editor, fixture, saved } = setup();
        click('.teams button');
        click('.player');
        click('.assist button');
        click('.player');
        editor.setType('yellow_card');
        expect(editor.player?.id).toBe(7);
        expect(editor.assist).toBeUndefined();
        editor.setType('red_ball');
        fixture.componentRef.setInput('busy', true);
        editor.submit();
        expect(saved).not.toHaveBeenCalled();
        fixture.componentRef.setInput('busy', false);
        editor.submit();
        expect(saved).toHaveBeenCalledOnceWith({
            eventType: 'red_ball',
            teamId: 1,
            minute: 25,
            half: 2,
            playerId: undefined,
            assistPlayerId: undefined,
        });
        editor.setType('own_goal');
        editor.submit();
        fixture.detectChanges();
        expect(saved.calls.count()).toBe(1);
        click('.player');
        editor.submit();
        expect(saved.calls.mostRecent().args[0].eventType).toBe('own_goal');
    });

    it('keeps only non-scoring corrections for protected results, including after reset', () => {
        const { editor } = setup(true);
        expect(editor.types).not.toContain('penalty_goal');
        expect(editor.types).not.toContain('own_goal');
        expect(editor.types).not.toContain('goal');
        expect(editor.types).toContain('yellow_card');
        expect(editor.types).toContain('penalty_missed');
        expect(editor.types).toContain(editor.type);
        editor.reset();
        expect(editor.types).toContain(editor.type);
    });

    it('only offers penalty events for corrections', () => {
        const { editor, fixture } = setup();
        expect(editor.types).not.toContain('penalty_goal');
        fixture.componentRef.setInput('correction', true);
        expect(editor.types).toContain('penalty_goal');
        expect(editor.types).toContain('penalty_missed');
    });
});
