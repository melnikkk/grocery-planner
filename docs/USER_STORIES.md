# Grocery Planner: MVP User Stories

Status: draft v0.4, 2026-12-26. Based on `PRODUCT.md` v1.2.

## How to use this document

- Read `PRODUCT.md` first. It explains why; this document defines what to build.
- Complete `TECH_TASKS.md` before starting US-01.
- Implement one story at a time, in the order of the overview table. IDs are fixed names, so US-17 comes right after US-03. Start a story only when its dependencies are done.
- A story is done when every acceptance criterion has been checked and earlier stories still work.
- Do not build anything listed under "Not included", or anything no story asks for.
- If a criterion is unclear or conflicts with another, stop and ask. Do not guess.
- Technical decisions are deliberately absent. They are in `TECH.md`.
- Do not reuse code from `foodgine`, `appjs-food-flow` or `appnd-food-flow`.

## Rules for every story

- **Shared data:** every member of a household can view, add, edit and delete everything in it. Nobody outside the household can see it.
- **Phone first:** every screen is fully usable on a phone.
- **Simple forms:** only fields marked required block saving. Optional fields never do.
- **Failed saves are visible:** if a change is not saved, the user is told and what they typed is kept.
- **Deleting asks first:** deleting a store, product, recipe or menu, and removing a member, needs confirmation. Removing a dish from a menu does not ask and can be undone, unless its recipe was deleted: then it cannot be put back, so it asks first.
- **Empty screens help:** an empty screen says what belongs there and offers the action to add it.

## Overview

| ID              | Story                                   | Depends on   |
| --------------- | --------------------------------------- | ------------ |
| **Milestone 1** | **A real shopping trip**                |              |
| US-01           | Access the shared household             | none         |
| US-02           | Manage stores                           | US-01        |
| US-03           | Manage products                         | US-02        |
| US-17           | Start with common products              | US-03        |
| US-04           | Save a recipe                           | US-17        |
| US-05           | Find, edit and delete recipes           | US-04        |
| US-06           | Plan a menu                             | US-05        |
| US-07           | Assign dishes to days                   | US-06        |
| US-08           | See the shopping list for a menu        | US-06        |
| US-09           | Add extras and adjust the list          | US-08        |
| US-10           | Shop in parallel                        | US-09        |
| US-11           | Move a missing product to another store | US-10        |
| US-12           | Update the list when the plan changes   | US-10        |
| US-18           | Add products to the list as extras      | US-10, US-12 |
| **Milestone 2** | **Faster repeat planning**              |              |
| US-13           | Reuse what we buy often                 | US-18        |
| US-14           | Copy a past menu                        | US-07        |
| **Milestone 3** | **Food warnings**                       |              |
| US-15           | Record allergies and dislikes           | US-03        |
| US-16           | See food warnings                       | US-15, US-08 |

---

## Milestone 1: A real shopping trip

### US-01: Access the shared household

As a household member, I want to open our shared space on my own phone, so that we both work with the same data.

**Acceptance criteria**

1. A member can sign in with their Google account, stays signed in between visits, and can sign out. There is no other way to sign in.
2. After signing in, the member sees their household as a circle with its first letter. Its name and members are on its own page, which the circle opens.
3. A member can add another person to the household by email, which is required, and remove a member. An added person is listed straight away, before they first sign in.
4. An added person can sign in with the Google account for that email and see the same data. Their name comes from Google; until they first sign in, their email is shown instead.
5. Someone who is not a member of the household, including a removed member, cannot see any of its data.
6. The last remaining member cannot be removed.

**Not included:** public sign-up, belonging to several households, roles and permissions. The first household and its first member are set up in advance.

### US-02: Manage stores

As a household member, I want to define the stores we visit, so that the list can be split between them.

**Acceptance criteria**

1. A member can add, rename and delete stores. The name is required.
2. Two stores in one household cannot have the same name. Letter case is ignored.
3. There is no fixed number of stores, and no store is created by default.
4. Deleting a store that products use is allowed after a warning stating how many. Those products then have no store.

**Not included:** addresses, opening hours, aisles, prices.

### US-03: Manage products

As a household member, I want to describe the products we buy, so that recipes and lists use the same names.

**Fields**

| Field       | Required | Notes                                      |
| ----------- | -------- | ------------------------------------------ |
| Name        | yes      | For example "Pizza flour"                  |
| Unit        | yes      | Usual unit: g, kg, ml, l, tsp, tbsp or pcs |
| Usual store | no       | One of the household's stores              |
| Buy fresh   | no       | Off by default                             |
| Buy often   | no       | Off by default, see US-13                  |
| Pack size   | no       | Amount and unit, for example 1 kg          |
| Brand note  | no       | Free text, for example "Caputo, blue pack" |

**Acceptance criteria**

1. A member can add, edit, delete and search products by part of the name.
2. Two products in one household cannot have the same name. Letter case is ignored.
3. "Pizza flour" and "Regular flour" can both exist and are never combined.
4. A pack size must be greater than zero and measured in a unit compatible with the product's unit.
5. A product used in a recipe cannot be deleted. The message names the recipes that use it. Deleted recipes do not count.
6. A member can show only the products of one store, or only those without a store.
7. The list shows each product's unit, usual store, "Buy fresh", "Buy often", pack size and brand note. A product without a store that is not bought fresh is marked "No store". The search stays in view while the list scrolls.

**Compatible units:** g with kg; ml with l, tsp (5 ml) and tbsp (15 ml); pcs only with pcs.

**Not included:** product categories, variants, several pack sizes for one product, photos, barcodes, stock at home.

### US-17: Start with common products

As a new household, I want a ready list of common products, so that I can enter recipes without creating every ingredient first.

**Acceptance criteria**

1. A new household starts with every product in `STARTER_PRODUCTS.md`, with the name and usual unit given there.
2. Store, pack size and brand note start empty, and "buy fresh" and "buy often" start off.
3. The products belong to the household. Editing or deleting one follows US-03 and does not affect other households.
4. Starter products and products the household adds look and behave the same.
5. A deleted starter product does not come back by itself.
6. A member can select several products and set their usual store, "buy fresh" or "buy often" in one action.

**Not included:** product categories, several languages, updating existing households when the starter list changes, converting between weight and pieces.

### US-04: Save a recipe

As a household member, I want to save a dish with its ingredients and source link, so that recipes are no longer spread between memory, bookmarks and videos.

**Acceptance criteria**

1. A recipe requires a name, a number of portions (whole number, 1 or more) and at least one ingredient.
2. An ingredient is a product with an optional amount and unit. The unit starts as the product's usual unit and can be any unit from US-03.
3. An ingredient without an amount is allowed and shown as "to taste".
4. An amount must be greater than zero. Decimals are allowed.
5. If a product does not exist yet, it can be created while entering the recipe, with only a name and unit, without losing what was entered.
6. The same product cannot be added twice to one recipe.
7. A recipe may have one source link, such as a web page or YouTube video, and a free-text note.
8. The source link must be a valid web address and opens from the saved recipe.

**Not included:** cooking steps, photos, cooking time, nutrition, importing ingredients from a link.

### US-05: Find, edit and delete recipes

As a household member, I want to browse our recipes and keep them correct, so that planning is quick.

**Acceptance criteria**

1. All recipes are listed alphabetically, each with its portions and number of ingredients, and can be searched by part of the name.
2. Opening a recipe shows its portions, ingredients, note and source link. It can be added to a current or coming menu from there, with the menu, portions and day already filled in.
3. Every field can be edited under the same rules as in US-04.
4. A recipe can be deleted. It can then no longer be added to menus, but menus that already contain it still show it and still count its ingredients.

**Not included:** tags, folders, favourites, ratings, sharing with other households.

### US-06: Plan a menu

As a household member, I want to choose the dishes for a period, so that the shopping list can be based on them.

**Acceptance criteria**

1. A member creates a menu by choosing a start and end date. Any length of one day or more is allowed, and no length is assumed.
2. The end date cannot be before the start date.
3. A member can add recipes to the menu. The portions to cook start as the recipe's own number and can be changed to any whole number of 1 or more.
4. The same recipe can be added more than once.
5. Portions can be changed and dishes removed later.
6. Menus are listed newest first by start date, and past menus can be opened. The list shows each menu's dishes and how far its shopping is, and marks the menus that include today.
7. Menus may cover overlapping dates.
8. A menu can be deleted. The confirmation says that its shopping list is deleted too.

**Not included:** planning which person eats what, breakfast/lunch/dinner slots, suggested dishes.

### US-07: Assign dishes to days

As a household member, I want to optionally give a dish a day, so that I can plan precisely or loosely.

**Acceptance criteria**

1. A dish added with the main button starts unassigned, and one added from a day starts on that day. One added from a recipe starts unassigned unless a day is chosen. A menu is complete and usable with no days assigned.
2. A dish can be assigned to any one day within the menu's dates, moved to another day, or made unassigned again.
3. Several dishes can share a day.
4. Once a dish has a day, the menu shows every one of its days in date order, with the dishes of each day and an "Any day" group for unassigned dishes. A dish can be added straight to any day. While no dish has a day, the menu shows only the list of dishes.
5. If the menu's dates change and a dish's day falls outside them, the dish becomes unassigned and is not removed.
6. Assigning days does not change the shopping list.

**Not included:** calendar integration, reminders.

### US-08: See the shopping list for a menu

As a household member, I want the app to add up everything our menu needs, so that nothing is forgotten.

**Acceptance criteria**

1. Every menu has exactly one shopping list from the start, with no step to create it. A menu without dishes has an empty list, which can still hold extras (US-09).
2. Ingredient amounts scale with portions: amount × portions to cook ÷ recipe portions.
3. The same product is added up across all dishes, converting compatible units.
4. Amounts of one product in incompatible units appear on one line as separate amounts, for example "200 g + 2 pcs".
5. A product used only "to taste" appears without an amount. If it also has amounts elsewhere, only those are shown.
6. Amounts are easy to read: 1000 g or more is shown in kg, 1000 ml or more in l. Pieces are rounded up to a whole number.
7. If a product has a pack size, the line also shows the packs to buy, rounded up. Amounts not compatible with the pack size are ignored in this calculation.
8. A line shows the product name, amount, packs and brand note, when they exist.
9. Lines are grouped by usual store. Products marked "buy fresh" appear only in the "Buy fresh" group. Other products with no store appear in "Any store".
10. Empty groups are not shown.

**Worked example**

| Recipe   | Recipe portions | Ingredients                                      | Portions to cook |
| -------- | --------------- | ------------------------------------------------ | ---------------- |
| Pizza    | 4               | Pizza flour 500 g, Tomatoes 400 g, Salt to taste | 6                |
| Pancakes | 4               | Regular flour 300 g, Milk 500 ml, Eggs 2 pcs     | 6                |
| Salad    | 2               | Tomatoes 300 g                                   | 4                |

Both flours have a pack size of 1 kg. Tomatoes are marked "buy fresh". All other products use Store A, except Salt, which has no store.

| Group     | Expected lines                                                                        |
| --------- | ------------------------------------------------------------------------------------- |
| Store A   | Pizza flour 750 g (1 × 1 kg); Regular flour 450 g (1 × 1 kg); Milk 750 ml; Eggs 3 pcs |
| Buy fresh | Tomatoes 1.2 kg                                                                       |
| Any store | Salt                                                                                  |

**Not included:** combining several menus into one list, prices, suggested replacements.

### US-09: Add extras and adjust the list

As a household member, I want to add other things and skip what we already have, so that the list matches what we really need to buy.

**Acceptance criteria**

1. A member can add an extra by typing a name. Amount and unit are optional and can be set later. The store is preset to the group being viewed.
2. An extra does not need to exist as a product. Adding one creates a product only when the member chooses to save it (US-18).
3. An extra appears in its store's group, in "Buy fresh" or in "Any store", as chosen. A product extra is placed as in US-18.2.
4. Only one-off items (US-18) always stay on a separate line, even if the menu needs something with the same name.
5. Extras can be edited and deleted.
6. A product's line can be marked "Already at home". It leaves the lines to buy, stays visible in a separate "Already at home" section, and can be put back. The section is folded and names its lines. Before the first tick, a page opened from the list marks lines with one tap each.
7. The amount on a menu line can be changed for this list only. The line shows it was edited, packs are recalculated, and the calculated amount can be restored.
8. These changes never alter the recipe, menu or product.

**Not included:** tracking stock at home, products we buy often (US-13).

### US-10: Shop in parallel

As a member shopping in one store while my partner is in another, I want to tick off what I have taken and see their progress, so that we finish quickly and buy nothing twice.

**Acceptance criteria**

1. The list can be filtered to a store, "Buy fresh" or "Any store". It can also show everything. A store filter shows that store's group and below it the "Any store" group, titled "You can also get here". "Buy fresh" and "Any store" show one group. Each filter shows the number of its lines left to take, also 0; lines taken or at home are not counted.
2. The filter is personal. Changing it does not affect the other member's screen.
3. One tap marks a line as taken, and another tap undoes it.
4. Taken lines stay visible but are clearly different and placed below the lines still to take.
5. Each group shows its progress, for example "7 of 12".
6. When one member ticks, unticks or changes a line, the other sees it within 5 seconds without refreshing.
7. A tick shows immediately, while it is being saved. If saving fails or takes more than 5 seconds, for example because there is no connection, the line returns to its previous state, clearly shows that the change was not saved, and offers a retry.
8. If both members change the same line at almost the same time, both screens end up showing the same result.
9. Lines can be ticked comfortably with one hand on a phone: the whole line except its actions button ticks it, and the filter stays in view while the list scrolls.
10. When a store filter is on and the store has a taken line and none left to take, the list says that everything from it is taken, with the number of "Any store" lines left, if any. That group then comes first, and the taken lines stay below it. Lines at home do not count.

**Not included:** offline use, notifications, showing who took an item.

### US-11: Move a missing product to another store

As a member whose store has run out of something, I want to move it to the other store, so that my partner can buy it while still there.

**Acceptance criteria**

1. Any line not yet taken, including an extra, can be moved to another store's group, "Buy fresh" or "Any store".
2. The other member sees the moved line within 5 seconds, clearly marked as moved.
3. A move affects this list only and never changes the product's usual store by itself. After moving a product's line to a store, the member can make it the product's usual store with a separate tap.
4. A moved line can be moved again or returned.
5. Progress counts in both groups update.

**Not included:** notifications, suggesting where a product is available.

### US-12: Update the list when the plan changes

As a household member, I want the list to follow changes to the menu, so that I do not have to rebuild it.

**Acceptance criteria**

1. While a menu's end date has not passed, its list's menu lines update without any extra action when dishes are added or removed, portions change, or a recipe or product is edited.
2. Once the end date has passed, none of these changes update the list, and the list says so. Lines can still be ticked and edited by hand. Moving the end date to today or later updates the list again.
3. A menu change never changes an extra or the extra part of a line, and never removes it.
4. Ticks, "Already at home" marks, moves to another store and edited amounts are kept.
5. If a taken or "Already at home" line now needs more, only the missing amount appears as a new line to take.
6. For a taken product with a pack size, the packs already bought count in full. The new line appears only if they no longer cover the need.
7. If a line needs less, its amount is reduced and its tick stays. What was already bought is remembered, so if the need rises again, only an amount beyond that appears as a new line.
8. If a product is no longer needed, its line disappears, unless it was already taken or has an extra (US-18.8). A taken line stays and is marked "No longer needed".
9. If an amount was edited by hand and the calculated amount changes, the edited amount stays and the line shows what the menu now needs.
10. A product has at most one line still to take. Unticking a line, or putting it back from "Already at home", combines it with the product's other line still to take, if there is one. The line that was unticked or put back keeps its own edited amount and move.

**Worked examples**

| Situation           | Before                     | Menu now needs | Result                                     |
| ------------------- | -------------------------- | -------------- | ------------------------------------------ |
| Taken, no pack size | 500 g taken                | 800 g          | 500 g stays taken; new line for 300 g      |
| Taken, 1 kg pack    | 500 g needed, 1 pack taken | 800 g          | Stays taken; no new line                   |
| Taken, 1 kg pack    | 500 g needed, 1 pack taken | 1.2 kg         | Stays taken; new line for 200 g (1 × 1 kg) |
| Already at home     | 500 g at home              | 800 g          | 500 g stays at home; new line for 300 g    |
| Not taken           | 500 g                      | nothing        | Line disappears                            |

**Not included:** a history of changes, undoing a menu change other than removing a dish.

**Milestone 1 check:** two people on two phones plan a menu, open its list, add extras, and complete a real trip to two stores using only the app.

### US-18: Add products to the list as extras

As a household member, I want the add field to find our products and save new ones, so that extras use the same names, stores and packs everywhere.

**Terms**

- **Product extra:** an extra linked to a product.
- **One-off item:** an extra that is only text.

**Acceptance criteria**

_Finding a product_ ([sketch A](https://claude.ai/artifact/XEwYjJHc8Y4jMBWNGoqYdm#artboard-Story18a))

1. Typing in the add field suggests products whose name contains the text, ignoring case. Products already on the list are shown as such.
2. Choosing a product not on the list adds it in one tap, with its brand note. It goes to "Buy fresh" if marked so, otherwise to its usual store. If it has neither, it goes to the group selected in the add field.
3. The amount is optional and can be set later. With a pack size, packs are calculated as in US-08.

_Adding a new name_ ([sketch B](https://claude.ai/artifact/XEwYjJHc8Y4jMBWNGoqYdm#artboard-Story18b))

4. If no product has exactly the typed name, two actions are offered: "Add just once" and "Add and save to Products".
5. Enter adds a one-off item. If a product has exactly that name (ignoring case), Enter chooses the product instead.
6. Saving creates a product with the typed name, the unit "pcs" and the selected store, if any. It can then be used in recipes and on other lists.

_Adding more of a listed product_ ([sketch C](https://claude.ai/artifact/XEwYjJHc8Y4jMBWNGoqYdm#artboard-Story18c))

7. Choosing a product already on the list asks how much to add. The amount joins the existing line, which shows both parts: "20 g menu + 250 g extra".
8. If the menu changes, only the menu part is recalculated. If the menu no longer needs the product, the line stays with the extra part.
9. If the line is already taken or "Already at home", only the missing amount appears as a new line, following US-12.5 and US-12.6 (packs already bought count in full).
10. The extra part can be changed or removed without affecting the menu part.

_Saving a one-off item later_ ([sketch D](https://claude.ai/artifact/XEwYjJHc8Y4jMBWNGoqYdm#artboard-Story18d))

11. A one-off item has "Save to Products" in its dots menu. The line keeps its amount, store and tick. The new product takes its unit, or "pcs" if it has none.
12. If a product with that name already exists, the item is linked to it and no second product is created.

_General_

13. Adding a product extra never changes the recipe, the menu or the product.
14. If a product is deleted, its extras stay on their lists as one-off items.
15. Lines no longer show the label "Extra".

**Worked examples**

| Situation                   | Before                         | Action                   | Result                                 |
| --------------------------- | ------------------------------ | ------------------------ | -------------------------------------- |
| Not on the list             | no coffee                      | Choose Coffee (Lidl)     | Coffee under Lidl, without an amount   |
| On the list, not taken      | Butter 20 g for the menu       | Add 250 g                | One line: Butter 270 g                 |
| Dish removed afterwards     | Butter 20 g menu + 250 g extra | Menu needs no butter     | Butter 250 g stays                     |
| Already taken, no pack size | Butter 20 g taken              | Add 250 g                | 20 g stays taken; new line for 250 g   |
| New name                    | no "Napkins" product           | Add and save to Products | Napkins is on the list and in Products |

**Not included:** correcting typos, suggesting from past lists, saving automatically.

---

## Milestone 2: Faster repeat planning

### US-13: Reuse what we buy often

As a household member, I want to mark products we buy often, so that I do not type coffee and snacks every time.

**Decided on 2026-12-27:** a "buy often" mark on products replaces the separate list of regular items, because an extra can already be a product (US-18).

**Acceptance criteria**

1. A product can be marked "buy often", in its form or for several products in one action. It is off by default. The product list shows it.
2. An extra on a list can be marked in one action from its dots menu. A one-off item is saved to Products (US-18.11, US-18.12) and marked. A product extra marks its product, and the mark can be removed there too.
3. While working on a list, a member can select several marked products and add them together.
4. Added products become normal product extras without an amount, placed as in US-18.2. What has neither "buy fresh" nor a usual store goes to the group being viewed. Changing them on the list does not change the product, and changing the mark does not change any list.
5. Marked products already on the list are shown as added and cannot be selected, so they are not added twice by accident. This also holds when the other member has just added them.
6. Products are never added to a list automatically.

**Not included:** a usual amount, schedules such as "every month", predicting what is running out.

### US-14: Copy a past menu

As a household member, I want to start from an earlier menu, so that planning a familiar period takes a minute.

**Acceptance criteria**

1. Any menu can be copied by choosing a new start date. The new menu has the same length, and its dates can be changed afterwards.
2. All dishes and portions are copied.
3. A dish assigned to a day keeps its position. A dish on day 3 of the old menu is on day 3 of the new one.
4. The new menu gets its own list, calculated from the copied dishes. Extras, ticks and manual changes are not copied.
5. Changing the copy does not change the original, and the reverse is also true.
6. Dishes whose recipe was deleted are not copied. The user is told which ones were left out.

**Not included:** menu templates, automatic rotation of menus.

---

## Milestone 3: Food warnings

### US-15: Record allergies and dislikes

As a household member, I want to record what each person cannot or does not want to eat, so that the app can warn us.

**Acceptance criteria**

1. Every household member can have restrictions. People who do not use the app, such as a child, can also be added with just a name. They are not members: they have no email and cannot sign in.
2. A restriction links one person to one product and is either an allergy or a dislike.
3. A person can have any number of restrictions, but only one per product.
4. Restrictions can be changed and removed.
5. Removing a person removes their restrictions.
6. A product linked to a restriction cannot be deleted. The message names the people concerned.

**Not included:** ingredient groups such as "all dairy", medical advice, severity levels.

### US-16: See food warnings

As a household member, I want to be warned about a conflicting dish, so that I can change the plan before shopping.

**Acceptance criteria**

1. When choosing a recipe for a menu, a recipe with a restricted product shows a warning before it is added.
2. The warning names the person, the product and the type, for example "Anna: allergy to peanuts".
3. The warning stays visible on the dish in the menu and on the product's line in the shopping list.
4. Allergies and dislikes are easy to tell apart, and allergies stand out more. The difference does not rely on colour alone.
5. Warnings never block adding a dish, using the list or ticking an item.
6. Adding, changing or removing a restriction updates the warnings on existing menus and lists.
7. Only one-off items (US-18) are not checked, as they are free text. The restrictions screen says so.

**Not included:** suggesting replacement dishes or ingredients.
