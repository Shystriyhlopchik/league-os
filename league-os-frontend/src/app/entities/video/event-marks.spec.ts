import { clipStart, parseVideoTime } from './event-marks';

describe('Recording event marks', () => {
    it('keeps the first five seconds within the recording', () => {
        expect([0, 3, 5, 6, 125].map(clipStart)).toEqual([0, 0, 0, 1, 120]);
    });

    it('accepts raw seconds and video clock formats', () => {
        expect(
            [' 0 ', '0:00', '42', '12:40', '62:10', '1:02:10', '23:59:59'].map(
                parseVideoTime,
            ),
        ).toEqual([0, 0, 42, 760, 3730, 3730, 86399]);
    });

    it('does not turn blank or invalid values into zero', () => {
        for (const value of [
            '',
            ' ',
            '-3',
            '2.5',
            '12:60',
            '0:1',
            '1:60:00',
            '86400',
            '24:00:00',
        ]) {
            expect(parseVideoTime(value)).toBeNull();
        }
    });
});
