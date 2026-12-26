// The frozen Market Snapshot record and the built-in sample report (STU-04). Saving is pure: no
// request of any kind, only the 15 record keys, no listing field, logo or raw response anywhere,
// and the effective brand colors fall back to Tran's when the agent's choice fails contrast.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkFairHousing } from '@tran/core/fair-housing';
import {
	buildSnapshotMetrics,
	snapshotAllowedNumbers,
	type AggregatedSample
} from '@tran/core/studio';
import type { ProfileInput } from '@tran/core/agent/types';
import { studioSnapshotV1 } from '#lib/ai/prompts/studio/snapshot.v1.ts';
import { numberPostCheck, numberWordsPostCheck } from '#lib/features/studio/post-checks.ts';
import {
	effectiveBrandColors,
	SAMPLE_AGENT_PROFILE,
	toDisclosureProfile
} from '#lib/features/shared/agent-profile/index.ts';
import { toMarketStatsInput } from '#lib/features/shared/markets/market-input.ts';
import {
	FORBIDDEN_SNAPSHOT_KEYS,
	SNAPSHOT_RECORD_KEYS,
	snapshotViolations
} from '#lib/storage/studio/tables.ts';
import { SNAPSHOT_SECTION_KEYS } from '#lib/storage/studio/types.ts';
import {
	SAMPLE_FETCHED_AT,
	SAMPLE_LISTINGS_SUMMARY,
	SAMPLE_MARKET_STATS,
	SAMPLE_SNAPSHOT_RECORD
} from '../fixtures/sample-snapshot';
import {
	buildRecordForSave,
	buildSnapshotRecord,
	fmrForSave,
	type BuildSnapshotArgs,
	type SaveInputs
} from './build-record';
import type { SnapshotFmr, SnapshotSectionKey } from '#lib/storage/studio/types.ts';

const ID = '3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b';
const NOW = '2026-10-07T12:00:00.000Z';

const LISTINGS: AggregatedSample = {
	kind: 'rental',
	seenAt: NOW,
	total: 3,
	byBedroom: [{ beds: 2, count: 3, min: 1500, max: 1700, median: 1600, medianDom: 12 }]
};

function args(over: Partial<BuildSnapshotArgs> = {}): BuildSnapshotArgs {
	return {
		id: ID,
		now: NOW,
		zip: SAMPLE_MARKET_STATS.zipCode,
		placeName: null,
		stats: SAMPLE_MARKET_STATS,
		fetchedAt: '2026-10-06T08:00:00.000Z',
		source: 'rentcast',
		listings: { sample: LISTINGS, fetchedAt: NOW },
		narrative: {
			text: 'Median rent is $1,615.',
			artifactId: null,
			provider: 'anthropic',
			model: 'claude-sonnet-5',
			sampleOutput: false
		},
		options: { eho: true, tranFooter: false, sections: ['keyFigures', 'rentTrend'] },
		profile: { ...SAMPLE_AGENT_PROFILE, brandPrimary: '#1F4E79', brandAccent: '#E8F0F8' },
		sample: false,
		...over
	};
}

/** Every key at every depth of a JSON value. */
function allKeys(v: unknown, out: string[] = []): string[] {
	if (Array.isArray(v)) v.forEach((x) => allKeys(x, out));
	else if (v !== null && typeof v === 'object') {
		for (const [k, x] of Object.entries(v)) {
			out.push(k);
			allKeys(x, out);
		}
	}
	return out;
}

const LISTING_FIELDS = [
	...FORBIDDEN_SNAPSHOT_KEYS,
	'id',
	'price',
	'latitude',
	'longitude',
	'listingType',
	'daysOnMarket'
];

afterEach(() => vi.unstubAllGlobals());

describe('buildSnapshotRecord', () => {
	it('derives metrics and chart series from the same stats with core and the Phase 7 mapper', () => {
		const r = buildSnapshotRecord(args());
		expect(r.metrics).toEqual(buildSnapshotMetrics(SAMPLE_MARKET_STATS));
		expect(r.series.rentTrend).toEqual(toMarketStatsInput(SAMPLE_MARKET_STATS));
		expect(r.series.priceToRent).toEqual(toMarketStatsInput(SAMPLE_MARKET_STATS));
		expect(r.listingsSample).toEqual(LISTINGS);
		expect(r.listingsFetchedAt).toBe(NOW);
		expect(r.createdAt).toBe(NOW);
		expect(r.fetchedAt).toBe('2026-10-06T08:00:00.000Z');
		expect(r.source).toBe('rentcast');
	});

	it('drops a chart whose side is missing', () => {
		const r = buildSnapshotRecord(args({ stats: { ...SAMPLE_MARKET_STATS, sale: null } }));
		expect(r.series.rentTrend).not.toBeNull();
		expect(r.series.priceToRent).toBeNull();
		const noRent = buildSnapshotRecord(args({ stats: { ...SAMPLE_MARKET_STATS, rental: null } }));
		expect(noRent.series.rentTrend).toBeNull();
		expect(noRent.series.priceToRent).toBeNull();
	});

	it('copies the disclosure fields and the effective brand colors, never the logo', () => {
		const profile: ProfileInput = {
			...SAMPLE_AGENT_PROFILE,
			brandPrimary: '#1F4E79',
			brandAccent: '#E8F0F8',
			logo: { base64: 'AAAA', mime: 'image/png', width: 1, height: 1, bytes: 3 }
		};
		const r = buildSnapshotRecord(args({ profile }));
		const colors = effectiveBrandColors(profile);
		expect(r.agent.disclosure).toEqual(toDisclosureProfile(profile));
		expect(r.agent.brandPrimary).toBe(colors.primary);
		expect(r.agent.brandAccent).toBe(colors.accent);
		expect(r.agent.hasLogo).toBe(true);
		expect(JSON.stringify(r)).not.toContain('AAAA');
		expect(allKeys(r)).not.toContain('logo');
	});

	it('falls back to the Tran colors (#A4452A / #F6E3D8) when the chosen colors fail', () => {
		const r = buildSnapshotRecord(
			args({
				profile: { ...SAMPLE_AGENT_PROFILE, brandPrimary: '#FFFF00', brandAccent: '#000000' }
			})
		);
		expect(r.agent.brandPrimary).toBe('#a4452a');
		expect(r.agent.brandAccent).toBe('#f6e3d8');
		const unset = buildSnapshotRecord(args({ profile: SAMPLE_AGENT_PROFILE }));
		expect(unset.agent.brandPrimary).toBe('#a4452a');
		expect(unset.agent.hasLogo).toBe(false);
	});

	it('holds only the record keys and no listing field, logo, raw or response at any depth', () => {
		const leaky = {
			...LISTINGS,
			formattedAddress: '1 Example Way',
			byBedroom: [{ ...LISTINGS.byBedroom[0], listingAgent: { name: 'x' } }]
		} as unknown as AggregatedSample;
		const r = buildSnapshotRecord(args({ listings: { sample: leaky, fetchedAt: NOW } }));
		// fmr is optional: absent unless the caller supplies the HUD block.
		expect(Object.keys(r).sort()).toEqual(SNAPSHOT_RECORD_KEYS.filter((k) => k !== 'fmr').sort());
		const keys = allKeys(JSON.parse(JSON.stringify(r)));
		for (const k of LISTING_FIELDS) expect(keys).not.toContain(k === 'id' ? 'listingId' : k);
		expect(keys.filter((k) => k === 'id')).toEqual(['id']);
		expect(snapshotViolations(r)).toEqual([]);
	});

	it('is deeply frozen and spends nothing: no request, no promise', () => {
		const globalFetch = vi.fn();
		vi.stubGlobal('fetch', globalFetch);
		const r = buildSnapshotRecord(args());
		expect(r).not.toBeInstanceOf(Promise);
		expect(Object.isFrozen(r)).toBe(true);
		expect(Object.isFrozen(r.metrics)).toBe(true);
		expect(Object.isFrozen(r.options.sections)).toBe(true);
		expect(Object.isFrozen(r.agent.disclosure)).toBe(true);
		expect(() => {
			(r as { zip: string }).zip = '00000';
		}).toThrow();
		expect(globalFetch).not.toHaveBeenCalled();
	});

	it('does not alias the caller options or narrative', () => {
		const a = args();
		const r = buildSnapshotRecord(a);
		a.options.sections.push('marketNotes');
		expect(r.options.sections).toEqual(['keyFigures', 'rentTrend']);
		expect(r.narrative).toEqual(a.narrative);
		expect(r.narrative).not.toBe(a.narrative);
	});
});

describe('SAMPLE_SNAPSHOT_RECORD', () => {
	const r = SAMPLE_SNAPSHOT_RECORD;
	const asOf = SAMPLE_FETCHED_AT;

	it('is the sample report for the sample agent', () => {
		expect(r.id).toBe('sample');
		expect(r.sample).toBe(true);
		expect(r.source).toBe('sample');
		expect(r.zip).toBe('74201');
		expect(r.placeName).toBe('Harlow Springs, OK');
		expect(r.agent.disclosure.fullName).toBe('Avery Sample');
		expect(r.agent.disclosure.brokerage).toBe('Sample Realty');
		expect(r.options).toEqual({
			eho: true,
			tranFooter: true,
			sections: [...SNAPSHOT_SECTION_KEYS]
		});
		expect(r.options.sections).toHaveLength(7);
		expect(r.listingsSample).toEqual(SAMPLE_LISTINGS_SUMMARY);
		expect(r.listingsSample?.kind).toBe('sale');
		expect(snapshotViolations(r)).toEqual([]);
	});

	it('uses core metrics and the keyless sample notes', () => {
		expect(r.metrics).toEqual(buildSnapshotMetrics(SAMPLE_MARKET_STATS));
		expect(r.metrics.months).toBe(24);
		expect(r.metrics.medianRent).toBe(1615);
		expect(r.metrics.saleDom).toBe(35);
		expect(r.metrics.rentByBedroom.map((b) => b.beds)).toEqual([0, 1, 2, 3, 4]);
		expect(r.narrative?.sampleOutput).toBe(true);
		expect(r.narrative?.text).toBe(
			studioSnapshotV1.sample!({ metrics: r.metrics, sample: r.listingsSample, asOf })
		);
		expect(r.narrative?.text.length).toBeGreaterThan(0);
	});

	it('the sample notes pass the snapshot number checks and the Fair Housing checker', () => {
		const text = r.narrative!.text;
		const allowed = snapshotAllowedNumbers(r.metrics, r.listingsSample, asOf);
		for (const check of [numberPostCheck('snapshot', allowed), numberWordsPostCheck()]) {
			expect(check(text)).toEqual([]);
		}
		expect(checkFairHousing(text)).toEqual([]);
	});
});

describe('buildSnapshotRecord fmr block', () => {
	const FMR: SnapshotFmr = {
		fiscalYear: 2027,
		zip: '74201',
		source: 'hud',
		kind: 'safmr',
		rents: [900, 1000, 1200, 1500, 1700],
		metro: { areaName: 'Alpha Metro, ZZ', rents: [800, 900, 1100, 1400, 1600] }
	};

	it('sets a deep-frozen, clone-safe copy when given, and leaves the metrics untouched', () => {
		const r = buildSnapshotRecord(args({ fmr: FMR }));
		expect(r.fmr).toEqual(FMR);
		expect(r.fmr).not.toBe(FMR);
		expect(Object.isFrozen(r.fmr)).toBe(true);
		expect(Object.isFrozen(r.fmr!.rents)).toBe(true);
		expect(structuredClone(r).fmr).toEqual(FMR);
		expect(snapshotViolations(r)).toEqual([]);
		expect(r.metrics).toEqual(buildSnapshotRecord(args()).metrics);
	});

	it('without fmr (or with null) the key is absent', () => {
		expect('fmr' in buildSnapshotRecord(args())).toBe(false);
		expect('fmr' in buildSnapshotRecord(args({ fmr: null }))).toBe(false);
	});
});

describe('fmrForSave', () => {
	const A = { zip: '74201', sample: false, now: new Date('2026-12-25T12:00:00.000Z') };
	const BUILT: SnapshotFmr = {
		fiscalYear: 2027,
		zip: '74201',
		source: 'hud',
		kind: 'metro',
		rents: null,
		metro: { areaName: 'Alpha Metro, ZZ', rents: [800, 900, 1100, 1400, 1600] }
	};

	it('returns what the lazy builder returns, called with the same arguments', async () => {
		const build = vi.fn(async () => BUILT);
		expect(await fmrForSave(A, build)).toBe(BUILT);
		expect(build).toHaveBeenCalledExactlyOnceWith(A);
	});

	it('a failed chunk import gives an unavailable block, so the record still builds', async () => {
		const fmr = await fmrForSave(A, () =>
			Promise.reject(new TypeError('Failed to fetch dynamically imported module'))
		);
		expect(fmr).toEqual({
			fiscalYear: 2027,
			zip: '74201',
			source: 'hud',
			kind: 'unavailable',
			rents: null,
			metro: null
		});
		expect(snapshotViolations(buildSnapshotRecord(args({ fmr })))).toEqual([]);
	});

	it('the unavailable block keeps the sample source for sample data', async () => {
		const fmr = await fmrForSave({ ...A, sample: true }, () => Promise.reject(new Error('x')));
		expect(fmr.source).toBe('sample');
		expect(fmr.kind).toBe('unavailable');
	});
});

describe('buildRecordForSave (the builder changes while the HUD files download)', () => {
	const WHEN = new Date('2026-12-25T12:00:00.000Z');
	const NOTES = {
		text: 'Median rent is $1,615.',
		artifactId: null,
		provider: null,
		model: null,
		sampleOutput: false
	};
	const blockFor = (zip: string): SnapshotFmr => ({
		fiscalYear: 2027,
		zip,
		source: 'hud',
		kind: 'safmr',
		rents: [900, 1000, 1200, 1500, 1700],
		metro: null
	});
	function inputs(sections: SnapshotSectionKey[]): SaveInputs {
		const { id, zip, placeName, stats, fetchedAt, source, listings, profile } = args();
		const options = { eho: true, tranFooter: false, sections };
		return { id, now: WHEN, zip, placeName, stats, fetchedAt, source, listings, options, profile };
	}
	/** A HUD download the test finishes by hand. */
	function slowFmr() {
		let finish!: (f: SnapshotFmr) => void;
		const fmr = vi.fn(() => new Promise<SnapshotFmr>((r) => (finish = r)));
		return { fmr, finish: (f: SnapshotFmr) => finish(f) };
	}

	it('asks for the HUD block of the ZIP being saved and freezes it into that record', async () => {
		const slow = slowFmr();
		const a = inputs(['keyFigures', 'hudFmr']);
		const saving = buildRecordForSave(a, { fmr: slow.fmr, narrative: async () => NOTES });
		expect(slow.fmr).toHaveBeenCalledExactlyOnceWith({ zip: a.zip, sample: false, now: WHEN });
		slow.finish(blockFor(a.zip));
		const r = await saving;
		expect(r.zip).toBe(a.zip);
		expect(r.fmr?.zip).toBe(a.zip);
		expect(r.createdAt).toBe(WHEN.toISOString());
		expect(snapshotViolations(r)).toEqual([]);
	});

	it('a row unticked or a ZIP changed during the download does not reach the record', async () => {
		const slow = slowFmr();
		const a = inputs(['keyFigures', 'hudFmr']);
		const zip = a.zip;
		const saving = buildRecordForSave(a, { fmr: slow.fmr, narrative: async () => NOTES });
		// The builder moves on while the files download.
		a.options.sections.splice(0);
		a.options.sections.push('rentTrend', 'marketNotes');
		a.zip = '00000';
		a.listings = null;
		slow.finish(blockFor(zip));
		const r = await saving;
		expect(r.options.sections).toEqual(['keyFigures', 'hudFmr']);
		expect(r.zip).toBe(zip);
		expect(r.fmr?.zip).toBe(zip);
		expect(r.listingsSample).not.toBeNull();
		expect(r.narrative).toBeNull();
	});

	it('with the HUD row unticked nothing is loaded and no block is stored', async () => {
		const fmr = vi.fn(async () => blockFor('74201'));
		const narrative = vi.fn(async () => NOTES);
		const r = await buildRecordForSave(inputs(['keyFigures', 'marketNotes']), { fmr, narrative });
		expect(fmr).not.toHaveBeenCalled();
		expect('fmr' in r).toBe(false);
		expect(r.narrative?.text).toBe(NOTES.text);
	});

	it('market notes are read only when their row is ticked', async () => {
		const narrative = vi.fn(async () => NOTES);
		const r = await buildRecordForSave(inputs(['keyFigures']), {
			fmr: async () => blockFor('74201'),
			narrative
		});
		expect(narrative).not.toHaveBeenCalled();
		expect(r.narrative).toBeNull();
	});

	it('a failed chunk import still gives a saved record with an unavailable block', async () => {
		const r = await buildRecordForSave(inputs(['keyFigures', 'hudFmr']), {
			fmr: () => Promise.reject(new Error('chunk')),
			narrative: async () => NOTES
		});
		expect(r.fmr?.kind).toBe('unavailable');
		expect(snapshotViolations(r)).toEqual([]);
	});
});
