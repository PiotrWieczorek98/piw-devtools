import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import InputError from '@/components/input-error';
import { GenerateButton, NumberList } from '@/components/tools/shared';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { describePesel, generatePesel } from '@/lib/pesel';
import type { PeselSex } from '@/lib/pesel';

export default function PeselGenerator() {
    const [count, setCount] = useState(5);
    const [birthDate, setBirthDate] = useState('');
    const [sex, setSex] = useState<PeselSex>('any');
    const [numbers, setNumbers] = useState<string[]>([]);
    const [errors, setErrors] = useState<{
        count?: string;
        birthDate?: string;
    }>({});

    const generate = (event?: FormEvent) => {
        event?.preventDefault();

        if (!Number.isInteger(count) || count < 1 || count > 100) {
            setErrors({ count: 'Choose between 1 and 100.' });

            return;
        }

        const generated = Array.from({ length: count }, () =>
            generatePesel(birthDate, sex),
        );

        if (generated.includes(null)) {
            setErrors({ birthDate: 'Pick a date between 1800 and 2299.' });

            return;
        }

        setErrors({});
        setNumbers(generated as string[]);
    };

    // Generate after mount, not during render, so server and client markup match.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => generate(), []);

    return (
        <div className="grid gap-6 sm:grid-cols-[14rem_1fr]">
            <form onSubmit={generate} className="space-y-4">
                <div className="grid gap-2">
                    <Label htmlFor="pesel-count">How many</Label>
                    <Input
                        id="pesel-count"
                        type="number"
                        min={1}
                        max={100}
                        value={count}
                        onChange={(e) => setCount(Number(e.target.value))}
                    />
                    <InputError message={errors.count} />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="pesel-birth-date">
                        Birth date, random if empty
                    </Label>
                    <Input
                        id="pesel-birth-date"
                        type="date"
                        min="1800-01-01"
                        max="2299-12-31"
                        value={birthDate}
                        onChange={(e) => setBirthDate(e.target.value)}
                    />
                    <InputError message={errors.birthDate} />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="pesel-sex">Sex</Label>
                    <Select
                        value={sex}
                        onValueChange={(value) => setSex(value as PeselSex)}
                    >
                        <SelectTrigger id="pesel-sex" className="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="any">Any</SelectItem>
                            <SelectItem value="male">Male</SelectItem>
                            <SelectItem value="female">Female</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <GenerateButton />
            </form>
            <NumberList
                numbers={numbers}
                describe={(number) => {
                    const details = describePesel(number);

                    return details
                        ? `${details.birthDate} · ${details.sex}`
                        : '';
                }}
            />
        </div>
    );
}
