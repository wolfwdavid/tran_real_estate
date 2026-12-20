// Pins that AffordabilityResult.svelte keeps routing the slider chunk through loadOnce. The helper's
// own unit test cannot see a component that stops calling it, so this reads the component source.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const SLIDER_IMPORT = "import('#lib/components/ui/slider/index.js')";

/** [start, end) of the balanced-parenthesis call whose name starts at `at` (name + "("). */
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

function pinProblems(src: string): string[] {
	const problems: string[] = [];
	const loads = spans(src, 'loadOnce(');
	const effects = spans(src, '$effect(');
	if (loads.length !== 1) problems.push('loadOnce( must appear exactly once');
	if (loads.some((l) => effects.some((e) => inside(l[0], e)))) {
		problems.push('loadOnce( call must sit at script top level, not inside $effect');
	}
	const literals: number[] = [];
	for (let i = src.indexOf(SLIDER_IMPORT); i !== -1; i = src.indexOf(SLIDER_IMPORT, i + 1)) {
		literals.push(i);
	}
	if (literals.some((p) => !loads.some((l) => inside(p, l)))) {
		problems.push('slider import() literal must appear only inside the loadOnce( argument');
	}
	const requests = spans(src, 'requestSlider(');
	if (!requests.some((r) => effects.some((e) => inside(r[0], e)))) {
		problems.push('requestSlider( must be called inside $effect');
	}
	return problems;
}

const GOOD = `
const requestSlider = loadOnce(() => ${SLIDER_IMPORT});
$effect(() => {
	if (result === null) return;
	requestSlider((m) => (Slider = m.Slider), () => (sliderFailed = true));
});
`;

describe('AffordabilityResult loadOnce wiring pin', () => {
	it('holds for the real component source', () => {
		const src = readFileSync(new URL('./AffordabilityResult.svelte', import.meta.url), 'utf8');
		expect(pinProblems(src)).toEqual([]);
	});

	it('accepts the good snippet', () => {
		expect(pinProblems(GOOD)).toEqual([]);
	});

	it('rejects loadOnce( created inside $effect', () => {
		const bad = `
$effect(() => {
	const requestSlider = loadOnce(() => ${SLIDER_IMPORT});
	requestSlider(() => {}, () => {});
});
`;
		expect(pinProblems(bad)).toEqual([
			'loadOnce( call must sit at script top level, not inside $effect'
		]);
	});

	it('rejects the import() literal placed directly in $effect with no loadOnce(', () => {
		const bad = `
$effect(() => {
	${SLIDER_IMPORT}.then((m) => (Slider = m.Slider));
});
`;
		expect(pinProblems(bad)).toEqual([
			'loadOnce( must appear exactly once',
			'slider import() literal must appear only inside the loadOnce( argument',
			'requestSlider( must be called inside $effect'
		]);
	});
});
