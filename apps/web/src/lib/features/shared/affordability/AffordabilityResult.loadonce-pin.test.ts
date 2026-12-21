// Pins that AffordabilityResult.svelte keeps routing the slider chunk through loadOnce. The helper's
// own unit test cannot see a component that stops calling it, so this reads the component source
// (comments stripped first). It is the cheap structural half: AffordabilityResult.slider-loads.browser
// .test.ts is the behavioural half and fails when the slider never mounts.
//
// shortcut: the scan is textual (strings are not parsed; `//` after a quote or colon is kept), good
// for this one component; upgrade to a real parse if the wiring ever stops being a single call.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const SLIDER = '#lib/components/ui/slider/index.js';

/** The script text of a component (or the whole snippet), with HTML, block and line comments removed. */
function scriptOf(src: string): string {
	const bare = src.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
	const script = /<script[^>]*>([\s\S]*?)<\/script>/.exec(bare)?.[1] ?? bare;
	return script.replace(/(?<![:'"\w])\/\/.*$/gm, '');
}

/** [start, end) of the balanced-parenthesis call whose name starts at `at`. */
function callSpan(src: string, at: number, name: string): [number, number] {
	let depth = 0;
	for (let i = at + name.length; i < src.length; i++) {
		if (src[i] === '(') depth++;
		else if (src[i] === ')' && --depth === 0) return [at, i + 1];
	}
	return [at, src.length];
}

const spans = (src: string, name: string): [number, number][] => {
	const out: [number, number][] = [];
	for (let i = src.indexOf(name); i !== -1; i = src.indexOf(name, i + 1)) {
		out.push(callSpan(src, i, name.slice(0, -1)));
	}
	return out;
};

const inside = (pos: number, [a, b]: [number, number]): boolean => pos >= a && pos < b;

/** Brace depth at `pos` (0 = top level of the script). */
function depthAt(src: string, pos: number): number {
	let d = 0;
	for (let i = 0; i < pos; i++) {
		if (src[i] === '{') d++;
		else if (src[i] === '}') d--;
	}
	return d;
}

const DYNAMIC_SLIDER = /\bimport\(\s*(['"])#lib\/components\/ui\/slider\/index\.js\1\s*\)/;
const STATIC_SLIDER =
	/^\s*import\s+(?!type\b)(?:[^;'"]*?\bfrom\s*)?['"][^'"]*\/slider\/[^'"]*['"]/m;

function pinProblems(raw: string): string[] {
	const src = scriptOf(raw);
	const problems: string[] = [];
	const loads = spans(src, 'loadOnce(');
	const effects = spans(src, '$effect(');
	if (loads.length !== 1) problems.push('loadOnce( must appear exactly once');
	if (loads.some((l) => depthAt(src, l[0]) !== 0 || effects.some((e) => inside(l[0], e)))) {
		problems.push('loadOnce( call must sit at script top level, not inside $effect or a function');
	}
	if (!loads.some((l) => DYNAMIC_SLIDER.test(src.slice(l[0], l[1])))) {
		problems.push('loadOnce( argument must be a dynamic import() of the slider module');
	}
	if (STATIC_SLIDER.test(src)) problems.push('the slider module must not be imported statically');
	const dynamics = [...src.matchAll(/\bimport\(\s*[^)]*\/slider\//g)];
	if (dynamics.some((d) => !loads.some((l) => inside(d.index, l)))) {
		problems.push('slider import() must appear only inside the loadOnce( argument');
	}
	const name = /\bconst\s+(\w+)\s*=\s*loadOnce\(/.exec(src)?.[1];
	const requests = name ? spans(src, `${name}(`) : [];
	const live = requests.filter((r) => effects.some((e) => inside(r[0], e)));
	if (live.length === 0) problems.push('the loadOnce function must be called inside $effect');
	const call = live.map((r) => src.slice(r[0], r[1])).join('\n');
	if (!/\(\s*(\w+)\s*\)\s*=>\s*\(?\s*Slider\s*=\s*\1\.Slider\s*\)?\s*,/.test(call)) {
		problems.push('the success callback must assign Slider = m.Slider');
	}
	if (!/=>\s*\(?\s*sliderFailed\s*=\s*true\s*\)?\s*\)?\s*$/.test(call)) {
		problems.push('the failure callback must set sliderFailed = true');
	}
	return problems;
}

const GOOD = `
const requestSlider = loadOnce(() => import('${SLIDER}'));
$effect(() => {
	if (result === null) return;
	requestSlider((m) => (Slider = m.Slider), () => (sliderFailed = true));
});
`;

/** GOOD with one replacement, asserted to have changed something so a typo cannot hide a plant. */
const plant = (from: string | RegExp, to: string): string => {
	const out = GOOD.replace(from, to);
	if (out === GOOD) throw new Error(`plant did not apply: ${String(from)}`);
	return out;
};

const NOOP_CALLBACK = plant('(m) => (Slider = m.Slider)', '() => {}');

describe('AffordabilityResult loadOnce wiring pin', () => {
	it('holds for the real component source', () => {
		const src = readFileSync(new URL('./AffordabilityResult.svelte', import.meta.url), 'utf8');
		expect(pinProblems(src)).toEqual([]);
	});

	it('accepts the good snippet, with single or double quotes', () => {
		expect(pinProblems(GOOD)).toEqual([]);
		expect(pinProblems(GOOD.replace(`'${SLIDER}'`, `"${SLIDER}"`))).toEqual([]);
	});

	it('rejects a commented-out call (line, block and HTML comments)', () => {
		const call = 'requestSlider((m) => (Slider = m.Slider), () => (sliderFailed = true));';
		for (const wrap of [(c: string) => `// ${c}`, (c: string) => `/* ${c} */`]) {
			expect(pinProblems(plant(call, wrap(call)))).toEqual([
				'the loadOnce function must be called inside $effect',
				'the success callback must assign Slider = m.Slider',
				'the failure callback must set sliderFailed = true'
			]);
		}
		const html = `<script lang="ts">${plant(call, '')}</script><!-- ${call} -->`;
		expect(pinProblems(html)).toContain('the loadOnce function must be called inside $effect');
		// A commented-out loadOnce( does not count as the call either.
		expect(pinProblems(plant('const requestSlider', '// const requestSlider'))).toContain(
			'loadOnce( must appear exactly once'
		);
	});

	it('rejects a no-op success callback', () => {
		expect(pinProblems(NOOP_CALLBACK)).toEqual([
			'the success callback must assign Slider = m.Slider'
		]);
	});

	it('rejects a no-op failure callback', () => {
		expect(pinProblems(plant('() => (sliderFailed = true)', '() => {}'))).toEqual([
			'the failure callback must set sliderFailed = true'
		]);
	});

	it('rejects a static (non-type) import of the slider module, but allows import type', () => {
		const statics = [
			`import { Slider } from '${SLIDER}';\n${GOOD}`,
			`import { Slider } from "${SLIDER}";\n${GOOD}`,
			`import Slider from '#lib/components/ui/slider/slider.svelte';\n${GOOD}`,
			`import '${SLIDER}';\n${GOOD}`
		];
		for (const bad of statics) {
			expect(pinProblems(bad), bad).toEqual(['the slider module must not be imported statically']);
		}
		expect(pinProblems(`import type { Slider as S } from '${SLIDER}';\n${GOOD}`)).toEqual([]);
	});

	it('rejects loadOnce( created inside $effect', () => {
		const bad = `
$effect(() => {
	const requestSlider = loadOnce(() => import('${SLIDER}'));
	requestSlider((m) => (Slider = m.Slider), () => (sliderFailed = true));
});
`;
		expect(pinProblems(bad)).toEqual([
			'loadOnce( call must sit at script top level, not inside $effect or a function'
		]);
	});

	it('rejects loadOnce( created inside some other function', () => {
		const bad = plant(
			/const requestSlider = loadOnce\(.*\);/,
			`function make() { return loadOnce(() => import('${SLIDER}')); }\nconst requestSlider = make();`
		);
		expect(pinProblems(bad)).toContain(
			'loadOnce( call must sit at script top level, not inside $effect or a function'
		);
	});

	it('rejects a call that is not inside $effect', () => {
		const bad = plant('$effect(() => {', 'function run() {').replace(/\}\);\s*$/, '}\n');
		expect(pinProblems(bad)).toEqual([
			'the loadOnce function must be called inside $effect',
			'the success callback must assign Slider = m.Slider',
			'the failure callback must set sliderFailed = true'
		]);
	});

	it('rejects the import() placed directly in $effect with no loadOnce(', () => {
		const bad = `
$effect(() => {
	import('${SLIDER}').then((m) => (Slider = m.Slider));
});
`;
		expect(pinProblems(bad)).toEqual([
			'loadOnce( must appear exactly once',
			'loadOnce( argument must be a dynamic import() of the slider module',
			'slider import() must appear only inside the loadOnce( argument',
			'the loadOnce function must be called inside $effect',
			'the success callback must assign Slider = m.Slider',
			'the failure callback must set sliderFailed = true'
		]);
	});

	it('rejects a second import() of the slider outside loadOnce(', () => {
		const bad = `${GOOD}\nconst again = () => import('${SLIDER}');\n`;
		expect(pinProblems(bad)).toEqual([
			'slider import() must appear only inside the loadOnce( argument'
		]);
	});

	it('rejects a loadOnce( whose argument is not the slider import (template literal or other module)', () => {
		for (const arg of [`\`${SLIDER}\``, "'#lib/other.js'"]) {
			const bad = plant(`'${SLIDER}'`, arg);
			expect(pinProblems(bad), arg).toContain(
				'loadOnce( argument must be a dynamic import() of the slider module'
			);
		}
	});

	it('rejects the loadOnce call removed', () => {
		const bad = `
$effect(() => {
	if (result === null) return;
	Slider = null;
});
`;
		expect(pinProblems(bad)).toEqual([
			'loadOnce( must appear exactly once',
			'loadOnce( argument must be a dynamic import() of the slider module',
			'the loadOnce function must be called inside $effect',
			'the success callback must assign Slider = m.Slider',
			'the failure callback must set sliderFailed = true'
		]);
	});

	it('rejects two loadOnce( calls', () => {
		const bad = `${GOOD}\nconst second = loadOnce(() => import('${SLIDER}'));\n`;
		expect(pinProblems(bad)).toContain('loadOnce( must appear exactly once');
	});
});
