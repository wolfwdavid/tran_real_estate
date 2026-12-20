// Configured build (analytics on), the build that ships: same exact cross-check and tracker-inclusive
// headroom as budget-transfer.spec.ts. The tracker chunk is the named uncounted allowance and the
// page loads carry a beacon-tagged user agent whose beacons are removed, as in analytics.configured.spec.ts.
import { fileURLToPath } from 'node:url';
import { budgetTransferTests } from './helpers/js-transfer';

budgetTransferTests(
	'configured',
	fileURLToPath(new URL('../../build-configured', import.meta.url))
);
