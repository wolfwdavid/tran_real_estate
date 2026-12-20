// Root build: the oracle (scripts/assert-budget.mjs initialJs) must match the JS a real Chromium
// fetches exactly (tolerance 0) on every cross-checked route, and each keeps HEADROOM_BYTES under
// BUDGET_BYTES counting the tracker chunk (D-02, D-03). Measurement lives in helpers/js-transfer.ts.
import { fileURLToPath } from 'node:url';
import { budgetTransferTests } from './helpers/js-transfer';

budgetTransferTests('root', fileURLToPath(new URL('../../build', import.meta.url)));
