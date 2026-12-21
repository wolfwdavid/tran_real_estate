// Portfolio summary copy (28-UI-SPEC "Portfolio summary route"). Every string on /print/portfolio/
// lives here so one sweep (summary-copy.test.ts) covers the lot. Only the print route imports this
// module: the portfolio page must not (its initial JS is budgeted).
import { formatDayMonthYear } from './dates';

export const ROUTE_TITLE = 'Portfolio summary: Tran Real Estate Tools';
export const ROUTE_DESCRIPTION =
	'A printable summary of the properties in your portfolio, with totals and upcoming lease ends.';
export const SHEET_TITLE = 'Portfolio summary';
export const documentTitle = (ymd: string): string => `Portfolio summary - ${ymd}`;
export const HYDRATING = 'Preparing your printout…';
export const BACK_LABEL = 'Back to portfolio';

export const SAMPLE_SENTENCE =
	'Sample data: the properties and every figure in this printout are made up.';
export const SAMPLE_ROW = 'Sample data: invented properties and figures';

export const HIDE_LABEL = 'Hide addresses';
export const HIDE_HELPER =
	'Replaces each address and property name with "Property 1", "Property 2" and so on, and each unit name with "Unit 1", "Unit 2", here and on paper. This choice is not saved.';
export const propertyLabel = (n: number): string => `Property ${n}`;
export const unitLabel = (n: number): string => `Unit ${n}`;
export const ANNOUNCE_HIDDEN = 'Addresses hidden. Properties are numbered.';
export const ANNOUNCE_SHOWN = 'Addresses shown.';

export const TABLE_HEADING = 'Properties';
export const TABLE_CAPTION =
	'One row for each property, with monthly figures, loan balance and equity';
export const COLUMNS = {
	property: 'Property',
	units: 'Units',
	rent: 'Monthly rent',
	expenses: 'Monthly expenses',
	cashFlow: 'Monthly cash flow',
	loan: 'Loan balance',
	equity: 'Equity'
} as const;
export const unitsCell = (occupied: number, total: number): string =>
	`${occupied} of ${total} occupied`;
export const lastEntered = (ymd: string): string => `Last entered ${formatDayMonthYear(ymd)}`;
export const LOAN_MISSING_SR = 'Not entered';
export const EQUITY_MISSING_SR = 'Needs a value estimate';
export const TABLE_FOOTNOTE =
	'A dash (—) means the figure was not entered. Monthly rent counts occupied units only. Equity is the value estimate minus the loan balance, and a blank loan balance counts as $0.';
export const NO_LEASE_DATES = 'No lease end dates entered.';

export const PROVENANCE =
	"Every figure is the owner's own entry in Tran Real Estate Tools: rents, expenses, loan payments, loan balances and value estimates. Nothing was looked up online. The date under each property is when it was last entered.";
export const PROVENANCE_SAMPLE = 'Sample figures from invented properties. None of this is real.';
export const DISCLAIMER_SHORT = 'Not investment, legal, or tax advice.';
export const DISCLAIMER_FULL =
	"This summary was prepared with Tran Real Estate Tools, a software tool. It is not investment, legal, or tax advice, and Tran is not a real estate brokerage. Every figure is arithmetic on the rents, expenses, loan payments, loan balances and value estimates entered by the person who printed it. A value estimate is that person's own figure. Tran did not look it up or check it. Verify every figure before you rely on it.";

export const EMPTY_HEADING = 'Nothing to print yet';
export const EMPTY_BODY =
	'Add a property to your portfolio first, then come back to print a summary.';
export const ERROR_HEADING = 'The summary could not be prepared';
export const ERROR_BODY =
	'Your portfolio could not be read from this browser. Go back to the portfolio and try again.';

export const subtitle = (properties: number, units: number): string =>
	`${properties} ${properties === 1 ? 'property' : 'properties'} · ${units} ${units === 1 ? 'unit' : 'units'}`;
