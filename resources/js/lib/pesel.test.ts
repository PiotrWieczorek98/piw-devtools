import { expect, test } from 'vitest';
import {
    describePesel,
    generateNip,
    generatePesel,
    weightedSum,
} from './pesel';

test('reads a 1900s birth date and male sex', () => {
    expect(describePesel('92071412357')).toEqual({
        birthDate: '1992-07-14',
        sex: 'M',
    });
});

test('reads a 2000s birth date from the +20 month offset and female sex', () => {
    expect(describePesel('05250312340')).toEqual({
        birthDate: '2005-05-03',
        sex: 'F',
    });
});

test('reads the 1800s from the +80 month offset', () => {
    expect(describePesel('99921012345')?.birthDate).toBe('1899-12-10');
});

test('rejects malformed input', () => {
    expect(describePesel('123')).toBeNull();
    expect(describePesel('92001412357')).toBeNull();
});

test('generated PESELs carry the date, sex and a valid checksum', () => {
    for (let i = 0; i < 50; i++) {
        const pesel = generatePesel('2001-05-07', 'female')!;

        expect(pesel).toMatch(/^012507\d{5}$/);
        expect(describePesel(pesel)).toEqual({
            birthDate: '2001-05-07',
            sex: 'F',
        });
        expect(weightedSum(pesel, [1, 3, 7, 9, 1, 3, 7, 9, 1, 3, 1]) % 10).toBe(
            0,
        );
    }
});

test('PESEL encodes the 1800s in the month, random dates stay valid', () => {
    expect(generatePesel('1899-12-31', 'male')).toMatch(
        /^999231\d{3}[13579]\d$/,
    );
    expect(generatePesel('1799-12-31', 'any')).toBeNull();

    for (let i = 0; i < 50; i++) {
        const year = Number(
            describePesel(generatePesel('', 'male')!)?.birthDate.slice(0, 4),
        );

        expect(year).toBeGreaterThanOrEqual(1950);
        expect(year).toBeLessThanOrEqual(2005);
    }
});

test('generated NIPs have a valid checksum', () => {
    for (let i = 0; i < 200; i++) {
        const nip = generateNip();

        expect(nip).toMatch(/^[1-9]\d{9}$/);
        expect(Number(nip[9])).toBe(
            weightedSum(nip, [6, 5, 7, 2, 3, 4, 5, 6, 7]) % 11,
        );
    }
});
