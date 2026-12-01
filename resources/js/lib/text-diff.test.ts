import { expect, test } from 'vitest';
import { diffKeys, diffTexts, foldUnchanged, prepareText } from './text-diff';
import type { DiffOptions } from './text-diff';

const plain: DiffOptions = {
    formatJson: false,
    sortKeys: false,
    sortLines: false,
    ignoreWhitespace: false,
    ignoreCase: false,
};

/** Rebuilds both sides from the ops, which proves the script is complete and ordered. */
function replay(a: string[], b: string[]) {
    const ops = diffKeys(a, b);

    return {
        left: ops.filter((op) => op.type !== 'insert').map((op) => a[op.a]),
        right: ops.filter((op) => op.type !== 'delete').map((op) => b[op.b]),
        edits: ops.filter((op) => op.type !== 'equal').length,
    };
}

test('diff ops replay both sides with a minimal number of edits', () => {
    const cases: [string, string, number][] = [
        ['', '', 0],
        ['abc', '', 3],
        ['', 'abc', 3],
        ['abcabba', 'cbabac', 5],
        ['xaby', 'xby', 1],
        ['kitten', 'sitting', 5],
    ];

    for (const [a, b, edits] of cases) {
        const result = replay(a.split(''), b.split(''));

        expect(result).toEqual({
            left: a.split(''),
            right: b.split(''),
            edits,
        });
    }
});

test('changed lines are paired with the differing words marked', () => {
    const rows = diffTexts('a\n"x": 1,\nb', 'a\n"x": 2,\nnew\nb', plain);

    expect(rows.map((row) => row.type)).toEqual([
        'equal',
        'change',
        'change',
        'equal',
    ]);
    expect(rows[1].left?.segments).toEqual([
        { text: '"x": ', changed: false },
        { text: '1', changed: true },
        { text: ',', changed: false },
    ]);
    expect(rows[2]).toMatchObject({ left: undefined, right: { number: 3 } });
});

test('ignore options make lines equal', () => {
    const rows = diffTexts('  Foo  bar', 'foo bar', {
        ...plain,
        ignoreWhitespace: true,
        ignoreCase: true,
    });

    expect(rows.map((row) => row.type)).toEqual(['equal']);
});

test('JSON is reformatted and keys sorted, plain text is left alone', () => {
    expect(prepareText('{"b":1,"a":[1]}', { ...plain, formatJson: true })).toBe(
        '{\n  "b": 1,\n  "a": [\n    1\n  ]\n}',
    );
    expect(
        prepareText('{"b":1,"a":{"d":1,"c":2}}', { ...plain, sortKeys: true }),
    ).toBe('{\n  "a": {\n    "c": 2,\n    "d": 1\n  },\n  "b": 1\n}');
    expect(prepareText('b\na', { ...plain, formatJson: true })).toBe('b\na');
    expect(prepareText('b\na', { ...plain, sortLines: true })).toBe('a\nb');
});

test('unchanged lines far from a change are folded', () => {
    const left = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const right = [...left];
    right[5] = 'F';

    const folded = foldUnchanged(
        diffTexts(left.join('\n'), right.join('\n'), plain),
        1,
    );

    expect(
        folded.map((item) =>
            item.kind === 'fold'
                ? `fold ${item.start}+${item.count}`
                : (item.row.left?.number ?? item.row.right?.number),
        ),
        // A lone unchanged row (line 8) is shown rather than folded.
    ).toEqual(['fold 0+4', 5, 6, 7, 8]);
});
