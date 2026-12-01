import { ArrowLeftRight } from 'lucide-react';
import { Fragment, useState } from 'react';
import { loadMemory } from '@/components/tools/json-formatter';
import type { MemorySlot } from '@/components/tools/json-formatter';
import { textareaClassName } from '@/components/tools/shared';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useStoredState } from '@/hooks/use-stored-state';
import { diffTexts, foldUnchanged, prepareText } from '@/lib/text-diff';
import type { DiffOptions, DiffSide } from '@/lib/text-diff';
import { cn } from '@/lib/utils';

const optionLabels: { key: keyof DiffOptions; label: string }[] = [
    { key: 'formatJson', label: 'Format JSON' },
    { key: 'sortKeys', label: 'Sort JSON keys' },
    { key: 'sortLines', label: 'Sort lines' },
    { key: 'ignoreWhitespace', label: 'Ignore whitespace' },
    { key: 'ignoreCase', label: 'Ignore case' },
];

function DiffCells({
    side,
    tone,
    changed,
}: {
    side?: DiffSide;
    /** Which column this is; also picks the highlight colour. */
    tone: 'removed' | 'added';
    changed: boolean;
}) {
    if (!side) {
        return (
            <div
                className={cn(
                    'col-span-2 bg-muted/60',
                    tone === 'added' && 'border-l',
                )}
            />
        );
    }

    const rowTone = !changed
        ? ''
        : tone === 'removed'
          ? 'bg-red-500/10'
          : 'bg-green-500/10';
    const markTone =
        tone === 'removed'
            ? 'bg-red-500/30 dark:bg-red-400/30'
            : 'bg-green-500/30 dark:bg-green-400/30';

    return (
        <>
            <div
                className={cn(
                    'px-2 text-right text-muted-foreground select-none',
                    tone === 'added' && 'border-l',
                    rowTone,
                )}
            >
                {side.number}
            </div>
            <div
                className={cn(
                    'pr-3 wrap-anywhere whitespace-pre-wrap',
                    rowTone,
                )}
            >
                {side.segments.map((segment, index) =>
                    segment.changed ? (
                        <mark
                            key={index}
                            className={cn('rounded-sm text-inherit', markTone)}
                        >
                            {segment.text}
                        </mark>
                    ) : (
                        <Fragment key={index}>{segment.text}</Fragment>
                    ),
                )}
            </div>
        </>
    );
}

/** Picks a JSON formatter memory slot; slots are read when the menu opens, so they're always current. */
function MemoryPicker({ onLoad }: { onLoad: (text: string) => void }) {
    const [slots, setSlots] = useState<MemorySlot[]>([]);
    const filled = slots
        .map((slot, index) => ({ ...slot, index }))
        .filter((slot) => slot.text.trim() !== '');

    return (
        <Select
            value=""
            onOpenChange={(open) => open && setSlots(loadMemory())}
            onValueChange={(index) => onLoad(slots[Number(index)].text)}
        >
            <SelectTrigger size="sm" aria-label="Load from memory">
                <SelectValue placeholder="Load from memory" />
            </SelectTrigger>
            <SelectContent>
                {filled.length === 0 ? (
                    <p className="px-2 py-1.5 text-sm text-muted-foreground">
                        Memory is empty. Save slots in the JSON formatter.
                    </p>
                ) : (
                    filled.map((slot) => (
                        <SelectItem key={slot.index} value={String(slot.index)}>
                            {slot.title || `Slot ${slot.index + 1}`}
                        </SelectItem>
                    ))
                )}
            </SelectContent>
        </Select>
    );
}

const CONTEXT_LINES = 3;

export default function TextDiff() {
    const [left, setLeft] = useStoredState('diff-left', '');
    const [right, setRight] = useStoredState('diff-right', '');
    const [options, setOptions] = useStoredState<DiffOptions>('diff-options', {
        formatJson: true,
        sortKeys: false,
        sortLines: false,
        ignoreWhitespace: false,
        ignoreCase: false,
    });
    const [hideUnchanged, setHideUnchanged] = useStoredState(
        'diff-hide-unchanged',
        true,
    );
    const [openedFolds, setOpenedFolds] = useState<number[]>([]);

    const hasInput = left !== '' || right !== '';
    const rows = hasInput
        ? diffTexts(
              prepareText(left, options),
              prepareText(right, options),
              options,
          )
        : [];
    const removed = rows.filter(
        (row) => row.type === 'change' && row.left,
    ).length;
    const added = rows.filter(
        (row) => row.type === 'change' && row.right,
    ).length;
    const items = hideUnchanged
        ? foldUnchanged(rows, CONTEXT_LINES).flatMap((item) =>
              item.kind === 'fold' && openedFolds.includes(item.start)
                  ? rows
                        .slice(item.start, item.start + item.count)
                        .map((row) => ({ kind: 'row' as const, row }))
                  : [item],
          )
        : rows.map((row) => ({ kind: 'row' as const, row }));

    return (
        <div className="grid gap-6">
            <div className="grid gap-4 lg:grid-cols-2">
                {[
                    {
                        id: 'diff-left',
                        label: 'Original',
                        value: left,
                        set: setLeft,
                    },
                    {
                        id: 'diff-right',
                        label: 'Changed',
                        value: right,
                        set: setRight,
                    },
                ].map((field) => (
                    <div key={field.id} className="grid content-start gap-2">
                        <div className="flex items-center justify-between gap-2">
                            <Label htmlFor={field.id}>{field.label}</Label>
                            <div className="flex gap-2">
                                <MemoryPicker onLoad={field.set} />
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={field.value === ''}
                                    onClick={() => field.set('')}
                                >
                                    Clear
                                </Button>
                            </div>
                        </div>
                        <textarea
                            id={field.id}
                            className={cn(textareaClassName, 'min-h-48')}
                            spellCheck={false}
                            placeholder="Paste text or JSON"
                            value={field.value}
                            onChange={(e) => field.set(e.target.value)}
                        />
                    </div>
                ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                {optionLabels.map(({ key, label }) => (
                    <div key={key} className="flex items-center gap-2">
                        <Checkbox
                            id={`diff-${key}`}
                            checked={options[key]}
                            onCheckedChange={(checked) =>
                                setOptions({
                                    ...options,
                                    [key]: checked === true,
                                })
                            }
                        />
                        <Label htmlFor={`diff-${key}`}>{label}</Label>
                    </div>
                ))}
                <div className="flex items-center gap-2">
                    <Checkbox
                        id="diff-hide-unchanged"
                        checked={hideUnchanged}
                        onCheckedChange={(checked) =>
                            setHideUnchanged(checked === true)
                        }
                    />
                    <Label htmlFor="diff-hide-unchanged">
                        Hide unchanged lines
                    </Label>
                </div>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="ml-auto"
                    disabled={!hasInput}
                    onClick={() => {
                        setLeft(right);
                        setRight(left);
                    }}
                >
                    <ArrowLeftRight /> Swap
                </Button>
            </div>
            {hasInput && (
                <section className="grid gap-2" aria-label="Differences">
                    <p className="flex gap-3 text-sm text-muted-foreground">
                        {removed + added === 0 ? (
                            'No differences'
                        ) : (
                            <>
                                <span className="text-red-600 dark:text-red-400">
                                    −{removed}{' '}
                                    {removed === 1 ? 'line' : 'lines'}
                                </span>
                                <span className="text-green-600 dark:text-green-400">
                                    +{added} {added === 1 ? 'line' : 'lines'}
                                </span>
                            </>
                        )}
                    </p>
                    <div className="max-h-[70vh] overflow-auto rounded-md border bg-white/50 dark:bg-transparent">
                        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)] font-mono text-sm leading-5">
                            {items.map((item, index) =>
                                item.kind === 'fold' ? (
                                    <button
                                        key={index}
                                        type="button"
                                        onClick={() =>
                                            setOpenedFolds([
                                                ...openedFolds,
                                                item.start,
                                            ])
                                        }
                                        className="col-span-4 border-y bg-muted/60 px-3 py-0.5 text-left font-sans text-xs text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                    >
                                        Show {item.count} unchanged lines
                                    </button>
                                ) : (
                                    <Fragment key={index}>
                                        <DiffCells
                                            side={item.row.left}
                                            tone="removed"
                                            changed={item.row.type === 'change'}
                                        />
                                        <DiffCells
                                            side={item.row.right}
                                            tone="added"
                                            changed={item.row.type === 'change'}
                                        />
                                    </Fragment>
                                ),
                            )}
                        </div>
                    </div>
                </section>
            )}
        </div>
    );
}
