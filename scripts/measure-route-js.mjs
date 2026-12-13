// Prints the initial JS and CSS (gzip -9) of one built route, using the budget oracle's own
// measurement. Measurement only: it gates nothing.
// usage: node scripts/measure-route-js.mjs <build dir> <build-relative page, e.g. investor/analyze/index.html>
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { initialCss, initialJs } from './assert-budget.mjs';

const [dir, page] = process.argv.slice(2);
if (!dir || !page) {
	console.error('usage: node scripts/measure-route-js.mjs <build dir> <page .html path>');
	process.exit(2);
}
if (!existsSync(join(dir, page))) {
	console.error(`${join(dir, page)}: page not found in the build`);
	process.exit(1);
}
const route = `/${page.replace(/index\.html$/, '')}`;
for (const [label, bytes] of [
	['initial JS', initialJs(dir, page)],
	['initial CSS', initialCss(dir, page)]
]) {
	console.log(`${route} ${label}: ${(bytes / 1024).toFixed(1)} KB gz (${bytes} bytes)`);
}
