import { sampleFmrData, type FmrData, type SampleFmrFixture } from '@tran/core/markets';

/**
 * Invented Fair Market Rents for the invented sample ZIPs. Dynamic import keeps the fixture in its
 * own chunk (never in the real-mode path); the caller passes the year so the label never looks stale.
 */
export async function loadSampleFmr(fiscalYear: number): Promise<FmrData> {
	const fixture = (await import('../fixtures/fmr.json')).default as SampleFmrFixture;
	return sampleFmrData(fixture, fiscalYear);
}
