// Owned-property record contract (INV-10, INV-14). Like deals, a row stores INPUTS only (units,
// expense lines, typed payment, entered balance and value); every figure is recomputed with the
// pure portfolio math in @tran/core/finance. No tenant, contact, income, purchase price or purchase
// date field exists on purpose (D-03, D-25): the price of a marked deal lives only in atPurchase.
//
// The zod/mini schemas validate every repo write and every backup import of the portfolio table.
import * as z from 'zod/mini';
import type { Syncable } from '@tran/core';
import {
	MAX_CENTS,
	MAX_OWNED_UNITS,
	MAX_UNIT_RENT_CENTS,
	type DealInputs
} from '@tran/core/finance';
import { PROPERTY_TYPES, dealInputsSchema, type PropertyType } from '../deals/schema';

export const MAX_NAME = 200;
export const MAX_ADDRESS = 300;
export const MAX_UNIT_LABEL = 60;
export const MAX_NOTES = 2000;
export const MAX_EXPENSE_LINES = 50;

export type OwnedExpenseKind =
	'management' | 'maintenance' | 'capex' | 'tax' | 'insurance' | 'hoa' | 'utilities' | 'custom';

export type OwnedExpenseLine =
	| { id: string; kind: OwnedExpenseKind; name: string; unit: 'pct'; bps: number | null }
	| { id: string; kind: OwnedExpenseKind; name: string; unit: 'usd'; cents: number | null };

export interface OwnedUnit {
	id: string;
	label: string;
	rentCents: number;
	occupied: boolean;
	/** Local calendar date YYYY-MM-DD; only meaningful when occupied. */
	leaseEnd: string | null;
}

/** A figure the investor typed plus the calendar day it last changed (D-11). */
export interface EnteredAmount {
	cents: number;
	enteredOn: string;
}

export interface PortfolioData {
	name: string;
	address: string;
	propertyType: PropertyType | null;
	units: OwnedUnit[];
	expenses: OwnedExpenseLine[];
	paymentCents: number | null;
	loanBalance: EnteredAmount | null;
	valueEstimate: EnteredAmount | null;
	notes: string;
	/** Soft hint to the deal it was marked from; never joined on (D-17). */
	sourceDealId?: string;
	/** Frozen copy of the deal's inputs when marked from a deal (D-15). */
	atPurchase?: DealInputs;
}

/** A stored property: Syncable fields (deletedAt omitted on live rows) + the data. */
export interface PortfolioRecord extends Syncable, PortfolioData {
	analyzerVersion: number;
}

// ------------------------------------------------------------------ schemas

const cents = z.number().check(z.int(), z.gte(0), z.lte(MAX_CENTS));
const bps = z.number().check(z.int(), z.gte(0), z.lte(10_000));
const stamp = z.iso.datetime();
const calendarDate = z.iso.date();
const id = z.string().check(z.minLength(1));
const expenseName = z.string().check(z.maxLength(MAX_NAME));

// The deals line union minus 'vacancy': vacancy is never modelled for an owned property (D-02).
const expenseKind = z.enum([
	'management',
	'maintenance',
	'capex',
	'tax',
	'insurance',
	'hoa',
	'utilities',
	'custom'
]);

const ownedExpenseLine = z.union([
	z.object({
		id,
		kind: expenseKind,
		name: expenseName,
		unit: z.literal('pct'),
		bps: z.nullable(bps)
	}),
	z.object({
		id,
		kind: expenseKind,
		name: expenseName,
		unit: z.literal('usd'),
		cents: z.nullable(cents)
	})
]);

const ownedUnit = z.object({
	id: z.string().check(z.uuid()),
	label: z.string().check(z.maxLength(MAX_UNIT_LABEL)),
	rentCents: z.number().check(z.int(), z.gte(0), z.lte(MAX_UNIT_RENT_CENTS)),
	occupied: z.boolean(),
	leaseEnd: z.nullable(calendarDate)
});

const enteredAmount = z.object({ cents, enteredOn: calendarDate });

const syncableShape = {
	id: z.string().check(z.uuid()),
	ownerId: z.literal('local'),
	createdAt: stamp,
	updatedAt: stamp,
	// Omitted on live rows; never null (the backup validator rejects null).
	deletedAt: z.optional(stamp),
	schemaVersion: z.number().check(z.int(), z.positive())
};

export const portfolioDataSchema = z.object({
	name: z.string().check(z.trim(), z.minLength(1), z.maxLength(MAX_NAME)),
	address: z.string().check(z.maxLength(MAX_ADDRESS)),
	propertyType: z.nullable(z.enum(PROPERTY_TYPES as [PropertyType, ...PropertyType[]])),
	units: z.array(ownedUnit).check(z.minLength(1), z.maxLength(MAX_OWNED_UNITS)),
	expenses: z.array(ownedExpenseLine).check(z.maxLength(MAX_EXPENSE_LINES)),
	paymentCents: z.nullable(cents),
	loanBalance: z.nullable(enteredAmount),
	valueEstimate: z.nullable(enteredAmount),
	notes: z.string().check(z.maxLength(MAX_NOTES)),
	sourceDealId: z.optional(z.string().check(z.uuid())),
	atPurchase: z.optional(dealInputsSchema)
});

export const portfolioRecordSchema = z.object({
	...syncableShape,
	...portfolioDataSchema.def.shape,
	analyzerVersion: z.number().check(z.int(), z.positive())
});
