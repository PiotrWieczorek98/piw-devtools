import { formatJson } from './json-format';

export type DiffOp = {
    type: 'equal' | 'delete' | 'insert';
    a: number;
    b: number;
};

// shortcut: past this many edits the remainder is shown as one replaced block; raise it if real inputs hit it.
const MAX_EDITS = 2000;

/**
 * Myers diff over two key sequences. Each op points at the item in `a` and/or `b`
 * (a delete only uses `a`, an insert only uses `b`).
 */
export function diffKeys(a: string[], b: string[]): DiffOp[] {
    // Trim the common head and tail first; most real diffs are small edits in big texts.
    let start = 0;

    while (start < a.length && start < b.length && a[start] === b[start]) {
        start++;
    }

    let endA = a.length;
    let endB = b.length;

    while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
        endA--;
        endB--;
    }

    const head: DiffOp[] = [];

    for (let i = 0; i < start; i++) {
        head.push({ type: 'equal', a: i, b: i });
    }

    const tail: DiffOp[] = [];

    for (let i = 0; i < a.length - endA; i++) {
        tail.push({ type: 'equal', a: endA + i, b: endB + i });
    }

    return [...head, ...myers(a, b, start, endA, endB), ...tail];
}

function myers(
    a: string[],
    b: string[],
    start: number,
    endA: number,
    endB: number,
): DiffOp[] {
    const n = endA - start;
    const m = endB - start;
    const limit = Math.min(n + m, MAX_EDITS);
    const offset = limit + 1;
    const v = new Int32Array(2 * limit + 3);
    const trace: Int32Array[] = [];

    for (let d = 0; d <= limit; d++) {
        trace.push(v.slice(offset - d, offset + d + 1));

        for (let k = -d; k <= d; k += 2) {
            let x =
                k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1])
                    ? v[offset + k + 1]
                    : v[offset + k - 1] + 1;
            let y = x - k;

            while (x < n && y < m && a[start + x] === b[start + y]) {
                x++;
                y++;
            }

            v[offset + k] = x;

            if (x >= n && y >= m) {
                return backtrack(trace, n, m, start);
            }
        }
    }

    const ops: DiffOp[] = [];

    for (let i = 0; i < n; i++) {
        ops.push({ type: 'delete', a: start + i, b: start });
    }

    for (let i = 0; i < m; i++) {
        ops.push({ type: 'insert', a: start + n, b: start + i });
    }

    return ops;
}

function backtrack(
    trace: Int32Array[],
    n: number,
    m: number,
    start: number,
): DiffOp[] {
    const ops: DiffOp[] = [];
    let x = n;
    let y = m;

    for (let d = trace.length - 1; d > 0; d--) {
        // Snapshot of the furthest x per diagonal before round d, indexed by k + d.
        const v = trace[d];
        const k = x - y;
        const fromAbove = k === -d || (k !== d && v[k - 1 + d] < v[k + 1 + d]);
        const prevK = fromAbove ? k + 1 : k - 1;
        const prevX = v[prevK + d];
        const prevY = prevX - prevK;

        while (x > prevX && y > prevY) {
            x--;
            y--;
            ops.push({ type: 'equal', a: start + x, b: start + y });
        }

        ops.push(
            fromAbove
                ? { type: 'insert', a: start + x, b: start + prevY }
                : { type: 'delete', a: start + prevX, b: start + y },
        );
        x = prevX;
        y = prevY;
    }

    while (x > 0 && y > 0) {
        x--;
        y--;
        ops.push({ type: 'equal', a: start + x, b: start + y });
    }

    return ops.reverse();
}

export type DiffOptions = {
    formatJson: boolean;
    sortKeys: boolean;
    sortLines: boolean;
    ignoreWhitespace: boolean;
    ignoreCase: boolean;
};

function sortJsonKeys(value: unknown): unknown {
    if (Array.isArray(value)) {
        return value.map(sortJsonKeys);
    }

    if (value && typeof value === 'object') {
        return Object.fromEntries(
            Object.keys(value)
                .sort()
                .map((key) => [
                    key,
                    sortJsonKeys((value as Record<string, unknown>)[key]),
                ]),
        );
    }

    return value;
}

/**
 * Text as it will be shown and compared. JSON options only apply when the text
 * parses; anything else is compared as plain text.
 */
export function prepareText(text: string, options: DiffOptions): string {
    let result = text;

    if (options.formatJson || options.sortKeys) {
        try {
            const parsed = JSON.parse(text);

            // shortcut: sorting goes through JSON.parse, so numbers beyond 2^53 lose precision; fine for diffing.
            result = options.sortKeys
                ? JSON.stringify(sortJsonKeys(parsed), null, 2)
                : formatJson(text, '  ');
        } catch {
            // Not JSON; compare as plain text.
        }
    }

    if (options.sortLines) {
        result = result
            .split('\n')
            .sort((x, y) => x.localeCompare(y))
            .join('\n');
    }

    return result;
}

function compareKey(text: string, options: DiffOptions): string {
    let key = options.ignoreWhitespace
        ? text.trim().replace(/\s+/g, ' ')
        : text;

    if (options.ignoreCase) {
        key = key.toLowerCase();
    }

    return key;
}

export type Segment = { text: string; changed: boolean };

export type DiffSide = { number: number; segments: Segment[] };

export type DiffRow = {
    type: 'equal' | 'change';
    left?: DiffSide;
    right?: DiffSide;
};

const tokenPattern = /\w+|\s+|[^\w\s]/g;

/** Word-level highlight of what differs between two paired lines. */
function inlineDiff(
    left: string,
    right: string,
    options: DiffOptions,
): [Segment[], Segment[]] {
    const leftTokens = left.match(tokenPattern) ?? [];
    const rightTokens = right.match(tokenPattern) ?? [];
    const ops = diffKeys(
        leftTokens.map((token) => compareKey(token, options)),
        rightTokens.map((token) => compareKey(token, options)),
    );
    const leftSegments: Segment[] = [];
    const rightSegments: Segment[] = [];

    for (const op of ops) {
        if (op.type !== 'insert') {
            leftSegments.push({
                text: leftTokens[op.a],
                changed: op.type === 'delete',
            });
        }

        if (op.type !== 'delete') {
            rightSegments.push({
                text: rightTokens[op.b],
                changed: op.type === 'insert',
            });
        }
    }

    return [merge(leftSegments), merge(rightSegments)];
}

/** Joins neighbouring segments with the same state so highlights read as one span. */
function merge(segments: Segment[]): Segment[] {
    const merged: Segment[] = [];

    for (const segment of segments) {
        const last = merged.at(-1);

        if (last && last.changed === segment.changed) {
            last.text += segment.text;
        } else {
            merged.push({ ...segment });
        }
    }

    return merged;
}

/**
 * Side-by-side rows: unchanged lines face each other, and each run of removed and
 * added lines is paired up line by line with the differing words marked.
 */
export function diffTexts(
    leftText: string,
    rightText: string,
    options: DiffOptions,
): DiffRow[] {
    const left = leftText.split('\n');
    const right = rightText.split('\n');
    const ops = diffKeys(
        left.map((line) => compareKey(line, options)),
        right.map((line) => compareKey(line, options)),
    );
    const rows: DiffRow[] = [];
    let deleted: number[] = [];
    let inserted: number[] = [];

    const flush = () => {
        for (let i = 0; i < Math.max(deleted.length, inserted.length); i++) {
            const a = deleted[i];
            const b = inserted[i];
            const [leftSegments, rightSegments] =
                a !== undefined && b !== undefined
                    ? inlineDiff(left[a], right[b], options)
                    : [
                          [{ text: left[a] ?? '', changed: false }],
                          [{ text: right[b] ?? '', changed: false }],
                      ];

            rows.push({
                type: 'change',
                left:
                    a === undefined
                        ? undefined
                        : { number: a + 1, segments: leftSegments },
                right:
                    b === undefined
                        ? undefined
                        : { number: b + 1, segments: rightSegments },
            });
        }

        deleted = [];
        inserted = [];
    };

    for (const op of ops) {
        if (op.type === 'delete') {
            deleted.push(op.a);
        } else if (op.type === 'insert') {
            inserted.push(op.b);
        } else {
            flush();
            rows.push({
                type: 'equal',
                left: {
                    number: op.a + 1,
                    segments: [{ text: left[op.a], changed: false }],
                },
                right: {
                    number: op.b + 1,
                    segments: [{ text: right[op.b], changed: false }],
                },
            });
        }
    }

    flush();

    return rows;
}

export type FoldedRow =
    | { kind: 'row'; row: DiffRow }
    | { kind: 'fold'; start: number; count: number };

/**
 * Hides runs of unchanged rows further than `context` rows from any change.
 * A fold is only made when it hides more than one row; `start` identifies it.
 */
export function foldUnchanged(rows: DiffRow[], context: number): FoldedRow[] {
    const nearChange = rows.map(() => false);

    rows.forEach((row, index) => {
        if (row.type === 'change') {
            const from = Math.max(0, index - context);
            const to = Math.min(rows.length - 1, index + context);

            for (let i = from; i <= to; i++) {
                nearChange[i] = true;
            }
        }
    });

    const result: FoldedRow[] = [];
    let index = 0;

    while (index < rows.length) {
        let end = index;

        while (end < rows.length && !nearChange[end]) {
            end++;
        }

        if (end - index > 1) {
            result.push({ kind: 'fold', start: index, count: end - index });
        } else if (end > index) {
            result.push({ kind: 'row', row: rows[index] });
        }

        if (end < rows.length) {
            result.push({ kind: 'row', row: rows[end] });
        }

        index = end + 1;
    }

    return result;
}
