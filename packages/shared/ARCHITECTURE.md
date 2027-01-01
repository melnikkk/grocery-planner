# Shared package architecture

`packages/shared` holds what both apps need: Zod schemas for requests and responses in `schemas/`, and the rules for units and shopping lists in `domain/`. The [root guide](../../ARCHITECTURE.md) shows how it fits with the rest, and [PRODUCT.md](../../PRODUCT.md) describes the same rules as a member sees them.

`domain/` has only pure functions: no database, HTTP, React or current time. The list calculation is the riskiest part of the app, so it is tested here on its own, also with random sequences of changes.

## Units

Amounts are entered in any unit and calculated in four base units, called dimensions here:

| Dimension | Base unit | Conversions                                 |
| --------- | --------- | ------------------------------------------- |
| Weight    | g         | 1 kg = 1000 g                               |
| Volume    | ml        | 1 l = 1000 ml, 1 tsp = 5 ml, 1 tbsp = 15 ml |
| Pieces    | pcs       | none                                        |
| Packs     | pack      | none                                        |

- The `pack` unit counts packs of any weight. It is not the pack size of a product, and the two are never converted into each other.
- A `Need` has one amount for each dimension. All empty means "to taste".
- Round to 3 decimals after summing and before counting packs, so that floating-point noise never adds a pack. A positive amount never becomes zero.
- Round for display only in `amount-text.ts`: whole g and ml from 10, up to 2 decimals below that and for kg and l, and pieces and packs up.

## Lines are stored, not calculated on read

Calculating the list on every read would need less storage, but the list of an ended menu must not change when a recipe does.

A line of a product has up to two parts: what the menu needs, and an extra. It counts for its menu part, or the manual amount if there is one, plus its extra. Amounts, packs and coverage all use this total. One-off items have no product and are never calculated.

## Recalculation

`recalculatedLines` runs for each product when dishes, recipes, products or the dates of a menu change. It changes only the menu part:

1. **Need:** what all dishes ask for, by dimension.
2. **Covered:** what the taken and at-home lines cover, minus their extras.
3. **Missing:** need minus covered, never below zero.
4. **Open line:** exists if something is missing, or if the product is needed and nothing covers it. It is updated in place, so it keeps its manual amount and move. If nothing is missing it goes, unless it has an extra.
5. **Taken and at-home lines:** share the need, oldest first, each up to what it covers beyond its extra.
6. **No longer needed:** open and at-home lines without an extra are deleted. Taken lines and lines with an extra stay, with `isNeeded` false.

## What a line covers

Saved when a line is taken or marked at home, and cleared when it is reopened. This is how lowering and raising a need never asks for something twice.

- **At home:** the larger of the need and the manual amount, plus the extra. What a pack size would add does not count.
- **Taken:** the same, or what the packs bought hold if that is more. Pieces and packs are rounded up.

The larger amount is chosen for each dimension apart. A line that switches directly between taken and at home never covers less than before.

**Reopening** a line merges the product's other open line into it, need and extra both, and then recalculates. The reopened line keeps its own manual amount and move.

## Adding an extra

1. The amount first fills what taken and at-home lines cover beyond their need and extra, oldest first.
2. The rest joins the open line, or becomes a new one.

An extra without an amount goes to the open line, else to the oldest taken or at-home line, else to a new one. Extras stay with their line: only reopening combines them.
