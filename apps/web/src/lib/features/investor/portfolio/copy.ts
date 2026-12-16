// Every user-visible string for the owned portfolio (Phase 25), verbatim from 25-UI-SPEC.md
// "Copywriting Contract". Components import from here and never write copy inline.
// Voice: the investor's own entries, never a verdict. copy.test.ts keeps it that way.
import { usd } from '@tran/core/format';
import { formatDayMonthYear } from './dates';

export { OVERVIEW_LOADING as PAGE_LOADING } from '../overview/overview-counts';

const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);

// ---- Page -----------------------------------------------------------------------------------
export const PAGE_TITLE = 'Portfolio';
export const ROUTE_TITLE = 'Portfolio: Tran Real Estate Tools';
export const NAV_LABEL = 'Portfolio';
export const PAGE_LEAD =
	'Keep track of the properties you own. Every figure comes from what you enter, and nothing on this page is looked up online.';
export const ADD_PROPERTY = 'Add property';
export const DISCLAIMER =
	'Not investment, legal, or tax advice. Tran is software, not a brokerage.';
export const CARDS_HEADING = 'Your properties';
export const DEAL_NOT_FOUND =
	'That saved deal could not be found, so no details were filled in. You can still add the property by hand.';

// ---- Totals strip ---------------------------------------------------------------------------
export const TOTALS_HEADING = 'Portfolio totals';
export const TOTALS_NOTE =
	'Totals come from the rents, expenses, loan balances and value estimates you entered.';
export const TOTALS_NOTE_SAMPLE =
	'Sample figures. These come from three invented properties and are not yours.';
export const TOTAL_TERMS = {
	rent: 'Monthly rent',
	expenses: 'Monthly expenses',
	cashFlow: 'Monthly cash flow',
	occupancy: 'Occupancy',
	debt: 'Total debt',
	equity: 'Equity'
} as const;
export const TOTAL_LINES = {
	rent: 'Occupied units only',
	cashFlow: 'After loan payments entered',
	debt: 'Loan balances you entered',
	equity: 'Value estimate minus loan balance. A blank loan balance counts as $0.'
} as const;
export const NO_LOANS = 'No loan balances entered';
export const NO_VALUES = 'No value estimates entered';
export const NOT_AVAILABLE_SR = 'Not available';

/** '7 of 8' */
export const occupancyValue = (occupied: number, total: number): string =>
	`${occupied} of ${total}`;
/** 'units occupied (88%)' */
export const occupancyRest = (pct: number): string => `units occupied (${pct}%)`;
/** '7 of 8 units occupied (88%)' */
export const occupancyLine = (occupied: number, total: number, pct: number): string =>
	`${occupancyValue(occupied, total)} ${occupancyRest(pct)}`;

export function coverageLine(covered: number, total: number): string {
	const head = `Equity covers ${covered} of ${total} ${plural(total, 'property', 'properties')}`;
	const missing = total - covered;
	if (missing <= 0) return `${head}.`;
	return `${head}; ${missing} ${plural(missing, 'has', 'have')} no value entered`;
}

// ---- Lease ends -----------------------------------------------------------------------------
export const LEASE_HEADING = 'Upcoming lease ends';
export const LEASE_NOTE =
	'Next 90 days, soonest first. Leases that already ended on occupied units come first.';
export const LEASE_EMPTY_NO_DATES =
	'No lease end dates entered yet. Add them when you edit a property.';
export const LEASE_EMPTY_NONE = 'No lease ends in the next 90 days.';
export const ENDED = 'Ended';

export function dayText(daysFromToday: number): string {
	if (daysFromToday === 0) return 'ends today';
	if (daysFromToday > 0) return `ends in ${daysFromToday} ${plural(daysFromToday, 'day', 'days')}`;
	const ago = -daysFromToday;
	return `ended ${ago} ${plural(ago, 'day', 'days')} ago`;
}
export const leaseRowName = (propertyName: string, unitLabel: string): string =>
	`${propertyName}, ${unitLabel}`;
export const leaseRowWhen = (ymd: string, daysFromToday: number): string =>
	`${formatDayMonthYear(ymd)} · ${dayText(daysFromToday)}`;

// ---- Empty and sample states ----------------------------------------------------------------
export const EMPTY_HEADING = 'No properties yet';
export const EMPTY_BODY =
	'Add a property you own and enter its rents, expenses and any loan. To start from a deal you saved, choose Mark as owned on its card in saved deals.';
export const GO_TO_DEALS = 'Go to saved deals';
export const SAMPLE_BADGE = 'Sample';
export const SAMPLE_BANNER =
	'These are three invented properties so you can see how the page works. Nothing here is saved. Add a property of your own and they are replaced by your figures.';
export const SAMPLE_CARD_LINE = 'Sample property with invented figures. Not saved.';

// ---- Add / edit dialog ----------------------------------------------------------------------
export const TITLE_ADD = 'Add property';
export const titleEdit = (name: string): string => `Edit ${name}`;
export const titleMark = (dealName: string): string => `Mark as owned: ${dealName}`;
export const DESC_ADD = 'Enter what you own and what it earns. Everything stays in this browser.';
export const DESC_EDIT =
	'Change any figure. The date beside a value estimate or loan balance changes only when you change that figure.';
export const DESC_MARK =
	'Filled in from your saved deal. Nothing is saved until you press Save property.';
export const SAVE_ADD = 'Save property';
export const SAVE_EDIT = 'Save changes';
export const SAVING = 'Saving…';
export const DISCARD = 'Discard changes';

export const duplicateWarning = (existingName: string): string =>
	`This deal is already in your portfolio as ${existingName}. Saving adds a second copy.`;
export const priceLine = (priceCents: number): string =>
	`Price on the saved deal: ${usd(priceCents)}`;
export const PRICE_LINE_2 = 'Kept with this property. It is not used as a value estimate.';
export const otherIncomeLine = (cents: number): string =>
	`Other income of ${usd(cents)} on the saved deal is not carried over.`;

// Property block
export const PROPERTY_HEADING = 'Property';
export const NAME_LABEL = 'Property name';
export const NAME_HELPER = 'If left blank, the address is used.';
export const ADDRESS_LABEL = 'Address (optional)';

// Units block
export const UNITS_HEADING = 'Units';
export const UNITS_HELPER = 'A single-family home is one unit. A vacant unit earns $0.';
export const UNIT_LABEL = 'Unit label';
export const UNIT_LABEL_HELPER = 'Use a label like "Unit 2A", not a person\'s name.';
export const UNIT_RENT = 'Monthly rent';
export const UNIT_OCCUPIED = 'Occupied';
export const UNIT_LEASE = 'Lease end (optional)';
export const UNIT_LEASE_HELPER = 'Leave blank if there is no end date.';
export const ADD_UNIT = 'Add unit';
export const REMOVE_UNIT = 'Remove unit';
export const removeUnitName = (label: string): string => `Remove ${label}`;
export const UNIT_LIMIT_NOTE = 'You can add up to 50 units.';
export const defaultUnitLabel = (n: number): string => `Unit ${n}`;

// Expenses block
export const EXPENSES_HEADING = 'Monthly expenses';
export const EXPENSES_HELPER =
	'Enter what you pay each month. Percent lines are worked out on rent from occupied units, so they fall when a unit is vacant. Vacancy is not a line: a vacant unit earns $0.';
/** cents null = a line has an error. */
export const expenseTotal = (cents: number | null): string =>
	`Monthly expenses: ${cents === null ? '—' : usd(cents)}`;

// Loan and value block
export const LOAN_HEADING = 'Loan and value';
export const PAYMENT_LABEL = 'Monthly loan payment (principal and interest)';
export const PAYMENT_HELPER = 'Leave blank if there is no loan.';
export const BALANCE_LABEL = 'Loan balance (from your statement)';
export const BALANCE_HELPER =
	'Enter the balance on your latest statement. Leave blank if you have none to enter.';
export const VALUE_LABEL = 'Your value estimate';
export const VALUE_HELPER = 'Your own figure. Tran does not look it up or check it.';
export const enteredText = (ymd: string): string => `entered ${formatDayMonthYear(ymd)}`;

// Notes block
export const NOTES_HEADING = 'Notes';
export const NOTES_LABEL = 'Notes (optional)';
export const NOTES_HELPER =
	'For your own reference. Leave out personal details about other people, and never paste API keys.';

// Validation
export const ERR_NOT_NUMBER = 'Enter a number, for example 1,250.';
export const errUnitRentBlank = (unitLabel: string): string =>
	`Enter a monthly rent for ${unitLabel}. Use $0 if it has none.`;
export const ERR_UNIT_RENT_RANGE = 'Enter a rent between $0 and $1,000,000.';
export const ERR_AMOUNT_RANGE = 'Enter an amount between $0 and $100,000,000.';
export const ERR_PERCENT_RANGE = 'Enter a percent between 0 and 100.';
export const ERR_DATE = 'Enter a real date, or leave it blank.';
export const errTooLong = (max: number): string => `Use ${max} characters or fewer.`;
export const ERR_NOTES_LONG = 'Notes can be up to 2,000 characters.';
export const formSummary = (n: number): string =>
	`${n} ${plural(n, 'field needs', 'fields need')} a fix before this can be saved.`;
export const SAVE_FAILED =
	'The property could not be saved. Your entries are still here. Try again.';

// ---- Remove flow ----------------------------------------------------------------------------
export const removeTitle = (name: string): string => `Remove ${name} from your portfolio?`;
export const REMOVE_BODY =
	'This removes the property and its units from your portfolio. A saved deal it came from is not changed. You can undo it right after.';
export const REMOVE_CONFIRM = 'Remove property';
export const REMOVE_BUSY = 'Removing…';
export const REMOVE_CANCEL = 'Keep property';
export const REMOVE = 'Remove';
export const EDIT_PROPERTY = 'Edit property';
export const UNDO = 'Undo';
export const removedLine = (name: string): string => `Removed ${name}.`;
export const restoredLine = (name: string): string => `Restored ${name}.`;
export const restoreFailed = (name: string): string =>
	`Could not restore ${name}. Try adding it again.`;
export const REMOVE_FAILED = 'The property could not be removed. Try again.';

// ---- Property card --------------------------------------------------------------------------
export const CARD_TERMS = {
	rent: 'Monthly rent',
	expenses: 'Monthly expenses',
	cashFlow: 'Monthly cash flow',
	capRate: 'Cap rate',
	dscr: 'DSCR',
	value: 'Your value estimate',
	balance: 'Loan balance (from your statement)',
	equity: 'Equity'
} as const;
export const CARD_LINES = {
	capRate: 'on your value estimate',
	equity: 'Value estimate minus loan balance'
} as const;
export const NOT_ENTERED = 'Not entered';
export const NEEDS_VALUE = 'Needs a value estimate';
export const CARD_NOTES = {
	'no-balance': 'No loan balance entered',
	'no-payment': 'No monthly payment entered, so cash flow is rent minus expenses.',
	'none-occupied':
		'No units are marked occupied, so rent is $0. Percent expense lines are worked out on occupied rent, so they are $0 too.',
	'no-tax': 'No property tax entered',
	'no-insurance': 'No insurance entered'
} as const;
export const unitsSummary = (n: number): string => `Units (${n})`;
export const VACANT = 'Vacant';
export const unitRent = (cents: number): string => `${usd(cents)} a month`;
export const vacantRent = (cents: number): string => `${usd(cents)} listed, earns $0 now`;
export const OCCUPIED_NO_LEASE = 'Occupied · no lease end entered';
export const occupiedWithLease = (ymd: string): string =>
	`Occupied · lease ends ${formatDayMonthYear(ymd)}`;
export const leaseEnded = (ymd: string): string =>
	`Occupied · lease ended ${formatDayMonthYear(ymd)}`;
export const NOTES_SUMMARY = 'Notes';
export const updatedLine = (relative: string): string => `Updated ${relative}`;

// ---- Announcements --------------------------------------------------------------------------
export const unitCountText = (n: number): string => `${n} ${plural(n, 'unit', 'units')}`;
export const unitAdded = (n: number): string => `Unit ${n} added. ${unitCountText(n)}.`;
export const unitRemoved = (label: string, remaining: number): string =>
	`${label} removed. ${unitCountText(remaining)}.`;
export const addedName = (name: string): string => `Added ${name}.`;
export const addedFromDeal = (name: string): string => `Added ${name} to your portfolio.`;
export const savedChanges = (name: string): string => `Saved changes to ${name}.`;

// ---- Saved deals card -----------------------------------------------------------------------
export const MARK_OWNED = 'Mark as owned';
export const MARKED_OWNED = 'Marked as owned';
export const OWNED_TAG = 'Owned';

// ---- Overview -------------------------------------------------------------------------------
export const OVERVIEW_TITLE = 'Owned properties';
export const OPEN_PORTFOLIO = 'Open portfolio';
export const overviewCount = (n: number): string => (n === 0 ? 'None owned yet' : `${n} owned`);
