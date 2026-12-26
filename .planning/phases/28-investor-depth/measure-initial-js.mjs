// Prints, per page and build dir, the file list initialJs() counts and the gz sum.
// Copies the logic of initialJs() in scripts/assert-budget.mjs (not edited) and asserts the sum
// equals initialJs() for the same page. Run from the repo root:
//   node .planning/phases/28-investor-depth/measure-initial-js.mjs [--grep <substring>...]
// --grep: fail (exit 1) if any counted file's source contains one of the substrings.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { initialJs } from '../../../scripts/assert-budget.mjs';

const DIRS = ['apps/web/build', 'apps/web/build-configured'];
// PAGES env (comma-separated) overrides the Phase 28 default, so later phases can reuse this.
const PAGES = process.env.PAGES?.split(',') ?? [
	'investor/analyze/index.html',
	'investor/portfolio/index.html'
];

const attr = (tag, name) => new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, 'i').exec(tag)?.[1];
const decode = (s) => s.replace(/&amp;/g, '&');

function resolveRef(root, base, page, ref) {
	const file = resolve(base, ref.split(/[?#]/)[0]);
	const rel = relative(root, file);
	if (rel.startsWith('..') || rel === '' || !existsSync(file) || !statSync(file).isFile()) {
		throw new Error(`${page}: bad ref ${ref}`);
	}
	return file;
}

function countedFiles(dir, page) {
	const html = readFileSync(join(dir, page), 'utf8');
	const refs = [];
	let boot = '';
	for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) {
		const href = attr(tag, 'href');
		if (/^modulepreload$/i.test(attr(tag, 'rel') ?? '') && href) refs.push(decode(href));
	}
	for (const [, attrs, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
		const src = attr(attrs, 'src');
		if (src) {
			refs.push(decode(src));
			continue;
		}
		if (/__sveltekit_\w+\s*=/.test(body)) boot += body;
		for (const [, t] of body.matchAll(/import\(\s*["'`]([^"'`]+\.js)["'`]\s*\)/g)) refs.push(t);
	}
	const root = resolve(dir);
	const base = dirname(join(root, page));
	const files = new Set([...new Set(refs)].map((r) => resolveRef(root, base, page, r)));
	const app = [...files].find((f) => /entry[\\/]app(\.[^\\/]*)?\.js$/.test(f));
	if (app) {
		const nodes = new Map(
			[...readFileSync(app, 'utf8').matchAll(/import\(`\.\.\/nodes\/(\d+)\.([^`]+)`\)/g)].map(
				(m) => [Number(m[1]), `../nodes/${m[1]}.${m[2]}`]
			)
		);
		const nodeIds = /\bnode_ids["']?\s*:\s*\[([^\]]*)\]/.exec(boot);
		const ids = [0, 1, ...(nodeIds[1].match(/\d+/g) || []).map(Number)];
		for (const id of ids) files.add(resolveRef(root, dirname(app), page, nodes.get(id)));
	}
	for (const f of files) {
		for (const [, t] of readFileSync(f, 'utf8').matchAll(
			/(?:from|import)\s*["'`]([^"'`]+\.js)["'`]/g
		)) {
			files.add(resolveRef(root, dirname(f), page, t));
		}
	}
	return [...files];
}

const args = process.argv.slice(2);
const needles = args[0] === '--grep' ? args.slice(1) : [];
let bad = 0;
for (const dir of DIRS) {
	for (const page of PAGES) {
		const files = countedFiles(dir, page);
		const sum = files.reduce((s, f) => s + gzipSync(readFileSync(f), { level: 9 }).length, 0);
		const oracle = initialJs(dir, page);
		console.log(`${dir} ${page}: ${sum} B gz (${files.length} files)${sum === oracle ? '' : ` MISMATCH oracle=${oracle}`}`);
		if (sum !== oracle) bad++;
		for (const f of files) {
			const hit = needles.filter((n) => readFileSync(f, 'utf8').includes(n));
			console.log(`  ${relative(resolve(dir), f).replace(/\\/g, '/')}${hit.length ? `  <-- CONTAINS ${hit}` : ''}`);
			if (hit.length) bad++;
		}
	}
}
process.exit(bad ? 1 : 0);
