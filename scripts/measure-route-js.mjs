// Prints the initial JS and CSS (gzip -9) of one built route, using the budget oracle's own
// measurement. Measurement only: it gates nothing.
// usage: node scripts/measure-route-js.mjs <build dir> <build-relative page, e.g. investor/analyze/index.html>
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { initialCss, initialJs } from './assert-budget.mjs';

const [dir, page] = process.argv.slice(2);
if (!dir || !page) {
	console.error('usage: node scripts/measure-route-js.mjs <build dir> <page .html path>');
	process.exit(2);
}
// One line and exit 1 for every failure: a missing page, a directory, or a reference the build lacks.
const fail = (message) => {
	console.error(message);
	process.exit(1);
};
if (!statSync(join(dir, page), { throwIfNoEntry: false })?.isFile()) {
	fail(`${join(dir, page)}: not a page file in the build`);
}
const route = `/${page.replace(/index\.html$/, '')}`;
let sizes;
try {
	sizes = [
		['initial JS', initialJs(dir, page)],
		['initial CSS', initialCss(dir, page)]
	];
} catch (e) {
	fail(e instanceof Error ? e.message : String(e));
}
for (const [label, bytes] of sizes) {
	console.log(`${route} ${label}: ${(bytes / 1024).toFixed(1)} KB gz (${bytes} bytes)`);
}
