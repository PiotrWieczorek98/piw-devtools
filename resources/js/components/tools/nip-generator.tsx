import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import InputError from '@/components/input-error';
import { GenerateButton, NumberList } from '@/components/tools/shared';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { generateNip } from '@/lib/pesel';

export default function NipGenerator() {
    const [count, setCount] = useState(5);
    const [generated, setGenerated] = useState<string[]>([]);
    const [countError, setCountError] = useState<string>();
    const [dashed, setDashed] = useState(false);

    const generate = (event?: FormEvent) => {
        event?.preventDefault();

        if (!Number.isInteger(count) || count < 1 || count > 100) {
            setCountError('Choose between 1 and 100.');

            return;
        }

        setCountError(undefined);
        setGenerated(Array.from({ length: count }, generateNip));
    };

    // Generate after mount, not during render, so server and client markup match.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => generate(), []);

    const numbers = generated.map((number) =>
        dashed
            ? number.replace(/^(\d{3})(\d{3})(\d{2})(\d{2})$/, '$1-$2-$3-$4')
            : number,
    );

    return (
        <div className="grid gap-6 sm:grid-cols-[14rem_1fr]">
            <form onSubmit={generate} className="space-y-4">
                <div className="grid gap-2">
                    <Label htmlFor="nip-count">How many</Label>
                    <Input
                        id="nip-count"
                        type="number"
                        min={1}
                        max={100}
                        value={count}
                        onChange={(e) => setCount(Number(e.target.value))}
                    />
                    <InputError message={countError} />
                </div>
                <div className="flex items-center gap-2">
                    <Checkbox
                        id="nip-dashed"
                        checked={dashed}
                        onCheckedChange={(checked) =>
                            setDashed(checked === true)
                        }
                    />
                    <Label htmlFor="nip-dashed" className="whitespace-nowrap">
                        Format as XXX-XXX-XX-XX
                    </Label>
                </div>
                <GenerateButton />
            </form>
            <NumberList numbers={numbers} />
        </div>
    );
}
