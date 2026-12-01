/** Month offsets encode the century: +80 → 1800s, +0 → 1900s, +20 → 2000s, +40 → 2100s, +60 → 2200s. */
const centuries = [
    { offset: 80, century: 1800 },
    { offset: 0, century: 1900 },
    { offset: 20, century: 2000 },
    { offset: 40, century: 2100 },
    { offset: 60, century: 2200 },
];

export type PeselDetails = { birthDate: string; sex: 'F' | 'M' };

/**
 * Reads the birth date and sex encoded in a PESEL. Assumes the number is
 * well-formed (as the generator returns it); returns null otherwise.
 */
export function describePesel(pesel: string): PeselDetails | null {
    if (!/^\d{11}$/.test(pesel)) {
        return null;
    }

    const encodedMonth = Number(pesel.slice(2, 4));
    const era = centuries.find(
        ({ offset }) => encodedMonth > offset && encodedMonth <= offset + 12,
    );

    if (!era) {
        return null;
    }

    const year = era.century + Number(pesel.slice(0, 2));
    const month = String(encodedMonth - era.offset).padStart(2, '0');

    return {
        birthDate: `${year}-${month}-${pesel.slice(4, 6)}`,
        sex: Number(pesel[9]) % 2 === 0 ? 'F' : 'M',
    };
}

function randomInt(min: number, max: number): number {
    return min + Math.floor(Math.random() * (max - min + 1));
}

/** Sum of digit × weight, the basis of both PESEL and NIP checksums. */
export function weightedSum(digits: string, weights: number[]): number {
    return weights.reduce(
        (sum, weight, index) => sum + weight * Number(digits[index]),
        0,
    );
}

export type PeselSex = 'any' | 'male' | 'female';

/**
 * A PESEL with a valid checksum for the given YYYY-MM-DD birth date (random
 * 1950–2005 when empty). Returns null for dates outside 1800–2299.
 */
export function generatePesel(birthDate: string, sex: PeselSex): string | null {
    let year: number;
    let month: number;
    let day: number;

    if (birthDate) {
        [year, month, day] = birthDate.split('-').map(Number);
    } else {
        const date = new Date(
            randomInt(Date.UTC(1950, 0, 1), Date.UTC(2005, 11, 31)),
        );
        [year, month, day] = [
            date.getUTCFullYear(),
            date.getUTCMonth() + 1,
            date.getUTCDate(),
        ];
    }

    const era = centuries.find(
        ({ century }) => year >= century && year < century + 100,
    );

    if (!era || !month || !day) {
        return null;
    }

    const sexDigit =
        sex === 'male'
            ? randomInt(0, 4) * 2 + 1
            : sex === 'female'
              ? randomInt(0, 4) * 2
              : randomInt(0, 9);
    const pad = (value: number, length: number) =>
        String(value).padStart(length, '0');
    const digits =
        pad(year % 100, 2) +
        pad(month + era.offset, 2) +
        pad(day, 2) +
        pad(randomInt(0, 999), 3) +
        sexDigit;

    return (
        digits +
        ((10 - (weightedSum(digits, [1, 3, 7, 9, 1, 3, 7, 9, 1, 3]) % 10)) % 10)
    );
}

/** A NIP with a valid checksum; it almost never belongs to a real company. */
export function generateNip(): string {
    for (;;) {
        const digits =
            String(randomInt(1, 9)) +
            String(randomInt(0, 99_999_999)).padStart(8, '0');
        const checksum = weightedSum(digits, [6, 5, 7, 2, 3, 4, 5, 6, 7]) % 11;

        // A checksum of 10 has no digit, so that number can't be a NIP.
        if (checksum !== 10) {
            return digits + checksum;
        }
    }
}
