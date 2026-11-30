// Root build: the oracle (scripts/assert-budget.mjs initialJs) must match the JS a real Chromium
// fetches on all nine gated routes within 1,024 B, and every gated route keeps 2,048 B (2 KB) of
// headroom under BUDGET_BYTES (D-02, D-03). Measurement lives in helpers/js-transfer.ts.
import { fileURLToPath } from 'node:url';
import { budgetTransferTests } from './helpers/js-transfer';

budgetTransferTests('root', fileURLToPath(new URL('../../build', import.meta.url)), 2048);
