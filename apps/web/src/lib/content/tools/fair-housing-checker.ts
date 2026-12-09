// Copy for /tools/fair-housing-checker/ (22-UI-SPEC "Page 1"). Lives under #lib/content so the
// banned-terms gate scans it. The phrase-list version and count are never typed here: callers
// pass them in from @tran/core/fair-housing/version. The words pass, compliant, clear, safe,
// approved, verified and certified must not appear (PUB-02: the checker never reports a pass
// state); the one exception is the disclaimer sentence "not a compliance review".

import type { FaqItem } from './shared';

export const CHECKER = {
	name: 'Fair Housing checker',
	docTitle: 'Fair Housing copy checker: Tran Real Estate Tools',
	h1: 'Fair Housing copy checker',
	description:
		'Paste ad copy and see which listed Fair Housing phrases appear, with the reason and a suggested alternative. Runs in your browser; nothing is sent.',
	lead: 'Paste the text of a rental or sale ad. The checker marks wording from a published list of phrases that fair housing guidance warns about, says why each is listed and suggests plainer wording.',
	privacy: 'Your text stays in this browser tab. Nothing is sent, saved or added to the address.',
	ogAlt: 'Fair Housing copy checker. Free tool from Tran Real Estate Tools.',
	disclaimerTitle: 'A writing aid, not legal advice',
	disclaimerBody:
		'This checker helps you review your own wording. It is not legal advice, and it is not a compliance review. Tran Real Estate Tools is software, not a real estate brokerage. For a legal question, ask a qualified housing attorney or your state fair housing agency.',
	disclaimerLink: 'Fair Housing statement',
	cardHeading: 'Check your ad copy',
	label: 'Ad copy to check',
	placeholder: 'Paste your listing description here.',
	helper:
		'Up to 5,000 characters. Longer text is cut off at the limit. Your text stays in this browser tab: nothing is sent, saved or added to the address.',
	check: 'Check copy',
	example: 'Try an example',
	resultsHeading: 'Results',
	emptyTitle: 'No copy checked yet',
	emptyBody:
		'Paste your ad copy above, or try an example, then press Check copy. Results appear here.',
	explainer:
		'Each listed phrase is marked in your text. Read the reason and the wording suggestion for each one. A listed phrase is not a legal finding.',
	markedHeading: 'Your copy, with listed phrases marked',
	listHeading: 'Listed phrases',
	why: 'Why it is listed',
	suggested: 'Suggested wording',
	removePhrase: 'Remove the phrase.',
	scopeHeading: 'What this checker covers',
	versionTerm: 'Phrase list version',
	countTerm: 'Listed phrases',
	questionsHeading: 'Questions'
} as const;

export const SEVERITY_LABEL = {
	block: 'Listed as discriminatory wording',
	warn: 'Listed as wording to review'
} as const;

/** Visually hidden prefix read before each marked phrase. */
export const SEVERITY_PREFIX = {
	block: `${SEVERITY_LABEL.block}: `,
	warn: `${SEVERITY_LABEL.warn}: `
} as const;

export const STATUS = {
	empty: 'Add some ad copy to check, then press Check copy.',
	one: '1 listed phrase found.',
	many: (n: number) => `${n} listed phrases found.`,
	none: 'No listed phrases found.',
	loading: 'Loading the checker.',
	noscript:
		'The checker needs JavaScript to run in your browser. Nothing is sent anywhere either way.',
	failedTitle: 'The checker could not load',
	failedBody: 'Reload the page to try again. Nothing was sent.'
} as const;

/** Zero-findings sentence; the page links "Fair Housing statement" after it. */
export const zeroBody = (count: number) =>
	`None of the ${count} listed phrases appear in this text. That does not mean the wording follows the law: the checker matches phrases, not meaning, and other words, images and context can still raise a problem. Read the`;

export const checkedAgainst = (count: number, version: string) =>
	`Checked against ${count} listed phrases, version ${version}.`;

export const scopeParagraphs = (count: number): readonly string[] => [
	`The checker looks for ${count} listed phrases in English-language rental and sale ad copy. It uses the same list as the drafting checks inside Tran's portals.`,
	'It matches wording, not meaning. It can miss problem wording that is not on the list, and it can mark a phrase that is fine in context. Some entries apply only in certain states; those say so when they appear. State and local laws may protect more than the federal Fair Housing Act.',
	'The list changes over time. Each change gets a new version number.'
];

/** One source for the visible h3s and the FAQPage JSON-LD. */
export const checkerFaq = (count: number): FaqItem[] => [
	{
		q: 'What does this checker look for?',
		a: `It looks for ${count} listed phrases, such as wording that points to who should or should not live in a home. Each one is on a published list with a reason and a suggested alternative. It does not read for meaning.`
	},
	{
		q: 'Does my text leave my browser?',
		a: "No. The check runs on this page. Nothing you type is sent, saved or added to the address. You can confirm this in your browser's network tab."
	},
	{
		q: 'What does "no listed phrases found" mean?',
		a: 'It means none of the listed phrases appear in your text. It is not a legal opinion and not a sign that your copy follows the law. Other wording, images and context can still be a problem.'
	}
];
