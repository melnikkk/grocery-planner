# Grocery Planner: Product Document

Status: v1.2, 2026-12-26. "Grocery Planner" is a working name.

The MVP is split into user stories in `USER_STORIES.md`.

## 1. Problem

A household does one large supermarket trip roughly every two weeks, plus small trips nearby for perishables. The shopping list is written from memory by the person who knows what will be cooked.

- Things get forgotten, because the list depends on one person's memory.
- The same dishes repeat, yet the list is rebuilt from zero each time.
- Recipes are scattered across memory, Chrome bookmarks and YouTube videos.
- The big trip covers two stores, because some products are only sold in one of them. The members split up, one per store.

## 2. Idea

Choose what you will cook for a period, add extras, and get a shared shopping list split by store.

`recipes → menu → shopping list ← extras`

**Success test:** making a list takes less effort than writing it from memory, and fewer things are forgotten.

**Principle:** simple beats complete, in both the interface and the code. An earlier attempt (`foodgine`) became overcomplicated in both, so this project starts from scratch and does not reuse it.

## 3. Users

A **household** is one or more people sharing recipes, menus and lists. Every member can view and edit everything. The first household has two adults, but nothing in the product assumes that number, specific stores, or a two-week period.

## 4. Concepts

| Concept          | Meaning                                                                                                                                                                           |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product          | Something you buy. Has a unit, a usual store, and "buy fresh" and "buy often" marks.                                                                                              |
| Recipe           | A dish: ingredients with quantities for a stated number of portions, plus an optional source link (web page or YouTube).                                                          |
| Menu             | Recipes chosen for a date range of any length, each with a number of portions to cook. A recipe may be assigned to a day or left unassigned.                                      |
| Extra            | Something added to a list by hand: snacks, coffee, household goods. It is a product or a one-off item that is only text. Products marked "buy often" can be added again together. |
| Store            | A place the household shops, defined by the household.                                                                                                                            |
| Shopping list    | Combined items from the menu and extras, grouped by store.                                                                                                                        |
| Food restriction | An allergy or dislike linking a person to a product.                                                                                                                              |

## 5. Main use cases

1. **Save a recipe.** Enter the ingredients and portions by hand, and attach the source link.
2. **Plan a menu.** Pick a date range, add recipes and portions, and optionally assign days. Or copy a past menu and adjust it.
3. **See a food warning.** Adding a recipe that conflicts with someone's allergy or dislike shows who and which product. The warning is repeated on the shopping list. It informs and never blocks.
4. **Create the list.** The app adds up ingredients across recipes. The user adds extras and removes what is already at home.
5. **Shop in parallel.** Members split up, one per store. Each opens the same list on a phone, filters by their store, and marks items as taken. The other sees progress within seconds. If a product is missing, it can be moved to the other store's group while the other member is still there.
6. **Top up perishables.** "Buy fresh" items stay in a separate group for small trips nearby.

## 6. MVP scope

**In**

- Household with shared editing
- A starter list of common products, each with its usual unit (`STARTER_PRODUCTS.md`)
- Recipes with manual entry and source links
- Menu with both planning styles: by day, or a simple pool of dishes
- Copying a past menu
- Extras, and products marked "buy often"
- Allergy and dislike warnings
- One list grouped by store, with a "buy fresh" group
- Marking items as taken, synced between members

**Out for now**

- Automatic recipe import from web pages or videos
- Automatic menu suggestions
- Pantry stock tracking
- Prices, budgets, nutrition and store integrations
- Offline use: opening, editing and ticking the list need a connection
- Dates for perishables: they stay in one "buy fresh" group
- Public sign-up, recipe sharing between households, and roles or permissions

**Build order**

1. Starter products → recipe → menu → list grouped by store, with extras typed in by hand, tickable on two phones. Usable for a real trip.
2. Products marked "buy often" and copying a past menu.
3. Allergy and dislike warnings.

## 7. Rules

- A new household starts with its own copy of the starter products and can edit or delete them freely.
- Every product has a usual unit (weight, volume, spoons or pieces). A recipe can use a different one.
- Ingredient quantities scale linearly with portions.
- The same product in compatible units is summed. Incompatible units (200 g and 2 pcs) appear as separate amounts under one product.
- Items that cannot replace each other are separate products with their own names: "Pizza flour" and "Regular flour".
- A product may have an optional pack size. The list then shows the amount needed and the packs to buy, rounded up: "Regular flour: 650 g, 1 × 1 kg".
- A product may have an optional note for a preferred brand. Brands are not separate products.
- Each product has one usual store. Moving it for a single list does not change that store.
- Changing the menu after the list exists updates the menu quantities. Extras stay in the list.
- Manual edits and taken marks also stay. If a taken item now needs more, the list shows the missing amount as not taken. Packs already bought count in full.

## 8. Risks

| Risk                                                                    | Response                                                                                                                                         |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Entering recipes is tedious, so the app is never filled                 | Start with the 10 most-cooked dishes. Reconsider import if this proves to be the blocker.                                                        |
| Many purchases are not from recipes                                     | Products marked "buy often" are in the MVP. Check against real past lists.                                                                       |
| Poor signal inside the supermarket                                      | Accepted for the MVP. A tick that fails to save must be shown as failed, never silently lost. Reconsider offline use after the first real trips. |
| Work stops before the shopping list exists, as happened with `foodgine` | Follow the build order in section 6. Keep recipes to ingredients and a link, without cooking steps.                                              |
| An existing app already does this well                                  | Try one before building (section 10).                                                                                                            |

## 9. Open questions

None for the MVP scope.

## 10. Validate before building

1. Take two or three real past lists and mark each item as recipe, regular or one-off.
2. Write down the 10 most-cooked dishes with quantities. This tests the biggest upfront cost.
3. Try one existing app (Mealie, Paprika or AnyList) for one shopping cycle and note what is missing.
