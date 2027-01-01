# Product

What Grocery Planner does today and the rules it follows. [ARCHITECTURE.md](ARCHITECTURE.md) explains how it is built. A pull request that changes what the app does changes this page too.

## Why it exists

A household does one large supermarket trip every week or two, plus small trips nearby for perishables. Written from memory, the shopping list depends on one person, is rebuilt from zero each time and forgets things. Recipes are scattered over memory, bookmarks and videos. The large trip often covers two stores, so the members split up.

The app turns a plan into that list: choose what to cook for a period, add extras, and get one shared list, split by store.

`recipes → menu → shopping list ← extras`

**Success test:** making a list takes less effort than writing it from memory, and fewer things are forgotten.

**Principle:** simple beats complete, in the interface and in the code.

## Concepts

| Concept       | Meaning                                                                                         |
| ------------- | ----------------------------------------------------------------------------------------------- |
| Household     | One or more people who share everything. Nobody outside it sees any of its data.                |
| Member        | Someone who signs in. Every member can view and change everything.                              |
| Person        | Someone who eats with the household but does not use the app, such as a child.                  |
| Store         | A place the household shops. The household defines its own; none exists by default.             |
| Product       | Something to buy, with a usual unit and optionally a usual store, a pack size and a brand note. |
| Recipe        | A dish: products with amounts for a number of portions, plus an optional link and note.         |
| Menu          | Recipes chosen for a range of dates. Every menu has exactly one shopping list, from the start.  |
| Dish          | A recipe on a menu, with the portions to cook and optionally a day.                             |
| Line          | One entry on a shopping list: to take, taken or already at home.                                |
| Product extra | A product added to a list by hand. It can share a line with what the menu needs.                |
| One-off item  | An extra that is only text, such as "Napkins". It always has its own line.                      |
| Restriction   | An allergy or a dislike that links a member or person to a product.                             |

## Rules everywhere

- The app is made for phones first, and needs a connection.
- A change by one member reaches the other members' open apps within seconds, without a refresh.
- A change that is not saved is always shown as not saved, and typed input is kept.
- Only required fields block saving.
- Deleting a store, product, recipe or menu, and removing a member or person, asks first. Extras, restrictions and dishes do not ask, except a dish that cannot be put back.
- An empty screen says what belongs there and how to add it.
- Status is never shown by color alone.

## Finding your way

Four tabs: **Menus**, **Shopping**, **Recipes** and **Products**. Stores open from Products. The circle with the household's first letter opens the household's page: members, allergies and dislikes, the theme and signing out.

- The app opens on the current menu, or on Menus if there is none. A menu is current from its first to its last day in the household's time zone. If several are, the one that starts last opens.
- Shopping opens the list used last on this device until its menu ends, then the menu not yet ended that starts first, or the newest one if all have ended.
- The theme is light, dark or the same as the phone. The choice belongs to the device.

## Household

- Sign-in is with Google only. A member stays signed in between visits.
- There is no public sign-up. The first member is set up with a command; after that, any member adds others by email.
- An added person is listed at once and can sign in with the Google account for that email. Their name comes from Google; until they sign in, their email is shown.
- A removed member loses access at once. Members can also remove themselves, but the last one cannot be removed.
- A person belongs to one household.
- The household's name and time zone are set when it is created and cannot be changed in the app.

## Stores and products

- Names of stores, and of products, are unique within the household, ignoring letter case.
- Deleting a store warns how many products use it. They then have no store, and its list lines move to "Any store".
- A product needs only a name and a unit: g, kg, ml, l, tsp, tbsp, pcs or pack. Pack is for what is bought by the pack whatever it weighs, such as gnocchi.
- A product can have one usual store, a pack size in a unit that fits its own, and a brand note. A product counted in packs has no pack size. Brands are a note, not separate products.
- **Buy fresh** puts a product in its own group on lists, for small trips nearby, whatever its store is.
- **Buy often** offers a product for adding again. It never adds anything by itself.
- What cannot replace each other is separate: "Pizza flour" and "Regular flour" are two products and are never combined.
- Products can be searched by part of the name and filtered by store, or by having none. Several can be given a store or marks in one action.
- A product used by a recipe or a restriction cannot be deleted, and the message names them. Deleted recipes do not count.

A new household starts with its own copy of the 120 [starter products](docs/STARTER_PRODUCTS.md), with only a name and a unit. They behave like any other product, and a deleted one does not come back by itself.

## Recipes

- A recipe needs a name, a number of portions and at least one ingredient. Each product appears once.
- An ingredient has an amount in any unit, or none, shown as "to taste".
- A missing product can be created while entering the recipe, without losing what was typed.
- The link opens the original web page or video. A recipe has no cooking steps.
- A deleted recipe can no longer be planned. Menus that contain it keep it and still count its ingredients.

## Menus

- A menu covers any range of one day or more. Menus can overlap.
- A dish starts with the recipe's portions, which can be changed. The same recipe can be added more than once.
- Days are optional. Once one dish has a day, the menu shows every day in order, then "Any day". Days never affect the shopping list.
- If the dates change and a dish's day falls outside them, the dish moves to "Any day".
- Removing a dish can be undone until the notice is dismissed or the page is left. Undo does not bring back manual changes on lines that only this dish needed. A dish whose recipe was deleted cannot be put back, so removing it asks first.
- A recipe can also be added to a current or coming menu from its own page or row.
- Menus are listed newest first, with their dishes and how far the shopping is.
- Any menu can be copied to a new start date, with the same length, dishes, portions and places in the menu. The copy is independent and gets its own list, without extras, ticks or manual changes. Dishes with a deleted recipe are left out and named.

## Shopping list

### What it contains

- Amounts scale with portions: amount × portions to cook ÷ portions of the recipe.
- The same product is added up over all dishes, converting between units that fit: g and kg; ml, l, tsp (5 ml) and tbsp (15 ml); pcs; pack.
- Amounts that do not fit stay apart on one line: "200 g + 2 pcs". A product needed only "to taste" has no amount.
- 1000 g and 1000 ml or more read as kg and l. Pieces and packs are rounded up.
- With a pack size, the line also shows the packs to buy, rounded up. Amounts in a unit that does not fit the pack are not counted in packs.
- Lines are grouped by usual store, then "Buy fresh", then "Any store" for products without a store.

Example, with packs of 1 kg for both flours, tomatoes bought fresh, no store for salt, and Store A for the rest:

| Recipe   | Recipe portions | Ingredients                                      | Portions to cook |
| -------- | --------------- | ------------------------------------------------ | ---------------- |
| Pizza    | 4               | Pizza flour 500 g, Tomatoes 400 g, Salt to taste | 6                |
| Pancakes | 4               | Regular flour 300 g, Milk 500 ml, Eggs 2 pcs     | 6                |
| Salad    | 2               | Tomatoes 300 g                                   | 4                |

| Group     | Lines                                                                                 |
| --------- | ------------------------------------------------------------------------------------- |
| Store A   | Pizza flour 750 g (1 × 1 kg); Regular flour 450 g (1 × 1 kg); Milk 750 ml; Eggs 3 pcs |
| Buy fresh | Tomatoes 1.2 kg                                                                       |
| Any store | Salt                                                                                  |

### Extras

- One field adds everything. Typing suggests products; a name that is not a product can be added just once, or added and saved to Products.
- A product goes to "Buy fresh" or its usual store. Without either, and for one-off items, it goes to the group chosen at the field.
- Choosing a product that is already listed asks how much to add. The line shows both parts: "20 g menu + 250 g extra". Each part can be changed apart from the other.
- "Buy often" shows the marked products and adds the chosen ones together. What is already listed cannot be added again there.
- A one-off item can be saved to Products later, also as "buy often". If a product has that name, the item is linked to it.
- Deleting a product turns its extras into one-off items.
- Adding an extra never changes a recipe or menu, and changes no existing product.

### Adjusting

- A product's line can be marked "Already at home", also from a page that checks the whole list with one tap each. That page is offered until the first line is taken.
- The amount the menu needs can be replaced for this list, and the calculated amount restored.
- A line not yet taken can be moved to another group, for example when a store has run out. It is marked as moved and can be returned.
- A move is for this list only. After moving a product to a store, the app offers to make that its usual store, which also ends "Buy fresh".

### Shopping together

- One tap on a line takes it, and another undoes it. A tick shows at once. If it is not saved within 5 seconds, it goes back, says so and offers a retry.
- Each group shows its progress, with the taken lines at the bottom.
- Everyone chooses their own filter: everything, one store, "Buy fresh" or "Any store". A store also shows what can be bought anywhere. When everything from the store is taken, the list says so and puts those lines first.
- If two members change one line at the same time, the last change counts and both see the same.

### When the plan changes

The list follows its menu until the menu's last day has passed. After that it says that it no longer updates, but it can still be ticked and changed by hand. Moving the end date to today or later brings it up to date.

- Ticks, marks, moves, edited amounts and extras are kept.
- If a taken or at-home line now needs more, only the missing amount appears as a new line. Packs already bought count in full.
- If it needs less, its amount goes down, but what was bought is remembered and never asked for again.
- A line that is no longer needed disappears. A taken line stays, marked "No longer needed", and a line with an extra keeps the extra.
- An edited amount stays, and the line shows what the menu needs now.
- A product has at most one line to take. Unticking a line joins it with that one.

| Before                     | Menu now needs | Result                                     |
| -------------------------- | -------------- | ------------------------------------------ |
| 500 g taken, no pack size  | 800 g          | 500 g stays taken; new line for 300 g      |
| 500 g needed, 1 kg taken   | 800 g          | Stays taken; no new line                   |
| 500 g needed, 1 kg taken   | 1.2 kg         | Stays taken; new line for 200 g (1 × 1 kg) |
| 500 g at home              | 800 g          | 500 g stays at home; new line for 300 g    |
| 500 g not taken            | nothing        | Line disappears                            |
| 20 g to take + 250 g extra | nothing        | 250 g stays                                |

## Allergies and dislikes

- Every member and person can have any number of restrictions, one for each product.
- Recipes with a restricted product warn before they are added to a menu. The warning stays on the dish and on the product's line, and names the person, the type and the product.
- Allergies stand out more than dislikes.
- Warnings inform and never block. They follow every change of a restriction.
- One-off items are only text, so they are not checked. If the warnings cannot be loaded, the page says so.

This is a reminder, not medical advice.

## What it does not do

Left out on purpose. Adding one of these is a product decision, not a missing piece:

- Importing recipes from web pages or videos, cooking steps, photos and nutrition
- Suggesting menus, or replacements for a dish or product
- Tracking what is in stock, and dates for perishables
- Prices, budgets, barcodes and store integrations
- Several pack sizes for a product, and product categories
- Restrictions for groups such as "all dairy"
- Meal slots, or who eats what
- Working offline, notifications and calendars
- Public sign-up, roles, belonging to several households and sharing between households
- Other languages than English

## Known risks

| Risk                                        | Response                                                                                 |
| ------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Entering recipes is tedious, so nobody does | Start with the 10 most-cooked dishes. Reconsider importing if this is what stops people. |
| Many purchases do not come from recipes     | "Buy often" and quick extras.                                                            |
| Poor signal in the supermarket              | A tick that is not saved is never lost silently. Reconsider offline use if it hurts.     |
| An outage at home takes the list down       | Accepted. [deploy/README.md](deploy/README.md) describes moving to a hosted server.      |
