// The ONLY import surface for routes and features (ESLint DATA_INTERNALS). Views read with
// createPeekStore/peek; only click handlers and the scheduler spend.
//
// Keep this list explicit and additive. Never re-export the RentCast client, fetch bridges,
// repos or grant issuing: those stay behind the gateway.
export {
	createDataRuntime,
	setDataRuntime,
	getDataRuntime,
	type DataRuntime,
	type CapPrompt,
	type KeyTestRecord,
	type RuntimeUsage
} from './runtime.svelte';
export { createPeekStore, type PeekStore } from './stores.svelte';
export { enableRentCastKeyTest, rentCastKeyTest } from './key-test.svelte';
export { hasSavedCap } from './ledger-repo';
export { checkSavedSearchesOnOpen, savedSearchRepo, type AlertsDeps } from './alerts';
export type { SchedulerResult, ConfirmInput, LockPort } from './scheduler';
export type { SavedSearchRepo, SavedSearchInput } from './saved-search-repo';
export {
	ReactiveSpendError,
	type DataGateway,
	type GatewayResult,
	type PeekResult,
	type CostEstimate
} from './gateway';
export type { ResolvedMode, DataMode, ModeReason } from './mode';
export type { DataSourcePref } from './tables';
export type { RentCastKeyState, RentCastKeyTestOutcome } from './platform';
export { SAMPLE_METROS } from './fixtures/sample-metros';
export {
	GatewayError,
	isGatewayError,
	type DataRequest,
	type GatewayErrorKind,
	type GatewayErrorDetail,
	type KeyTestOutcome,
	type Provenance
} from '@tran/core/request';
// Read-only static-file loader for the HUD benchmark, not a fetch bridge or a gateway path.
export { loadHudFmr, type HudFmr } from './hud/load';
// Lazy wrappers: a static re-export puts both loaders and their validators in the eager data
// chunk (Phase 30 budget, D-19). A failed chunk load reads as null, like a failed file load.
export const loadHudSafmr = () =>
	import('./hud/loadSafmr').then((m) => m.loadHudSafmr()).catch(() => null);
export const loadHudHistory = () =>
	import('./hud/loadHistory').then((m) => m.loadHudHistory()).catch(() => null);
export { loadSampleFmr } from './hud/sample';
