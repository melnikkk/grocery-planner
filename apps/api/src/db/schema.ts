import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { lineStatuses, listGroups, restrictionTypes, units } from '@grocery-planner/shared';

const id = () =>
  uuid('id')
    .default(sql`pg_catalog.gen_random_uuid()`)
    .primaryKey();

const deletedAt = () => timestamp('deleted_at', { withTimezone: true });

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
};

export const households = pgTable(
  'households',
  {
    id: id(),
    name: text('name').notNull(),
    timeZone: text('time_zone').notNull(),
    ...timestamps,
  },
  (table) => [check('households_name_not_blank', sql`btrim(${table.name}) <> ''`)],
);

export const users = pgTable(
  'users',
  {
    id: id(),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    emailVerified: boolean('email_verified').default(false).notNull(),
    image: text('image'),
    ...timestamps,
  },
  (table) => [check('users_email_lower_case', sql`${table.email} = lower(${table.email})`)],
);

export const sessions = pgTable(
  'sessions',
  {
    id: id(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    token: text('token').notNull().unique(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    ...timestamps,
  },
  (table) => [index('sessions_user_id_idx').on(table.userId)],
);

export const accounts = pgTable(
  'accounts',
  {
    id: id(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    password: text('password'),
    ...timestamps,
  },
  (table) => [
    index('accounts_user_id_idx').on(table.userId),
    uniqueIndex('accounts_provider_account_idx').on(table.providerId, table.accountId),
  ],
);

export const verifications = pgTable(
  'verifications',
  {
    id: id(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (table) => [index('verifications_identifier_idx').on(table.identifier)],
);

export const members = pgTable(
  'members',
  {
    id: id(),
    householdId: uuid('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    email: text('email').notNull().unique(),
    userId: uuid('user_id')
      .unique()
      .references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (table) => [
    check('members_email_lower_case', sql`${table.email} = lower(${table.email})`),
    index('members_household_id_idx').on(table.householdId),
  ],
);

export const stores = pgTable(
  'stores',
  {
    id: id(),
    householdId: uuid('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    ...timestamps,
  },
  (table) => [
    check('stores_name_not_blank', sql`btrim(${table.name}) <> ''`),
    uniqueIndex('stores_household_name_unique').on(table.householdId, sql`lower(${table.name})`),
  ],
);

export const unit = pgEnum('unit', units);

export const products = pgTable(
  'products',
  {
    id: id(),
    householdId: uuid('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    unit: unit('unit').notNull(),
    storeId: uuid('store_id').references(() => stores.id, { onDelete: 'set null' }),
    buyFresh: boolean('buy_fresh').default(false).notNull(),
    buyOften: boolean('buy_often').default(false).notNull(),
    packAmount: numeric('pack_amount', { precision: 12, scale: 3, mode: 'number' }),
    packUnit: unit('pack_unit'),
    brandNote: text('brand_note'),
    deletedAt: deletedAt(),
    ...timestamps,
  },
  (table) => [
    check('products_name_not_blank', sql`btrim(${table.name}) <> ''`),
    check('products_pack_amount_positive', sql`${table.packAmount} > 0`),
    check(
      'products_pack_complete',
      sql`(${table.packAmount} is null) = (${table.packUnit} is null)`,
    ),
    uniqueIndex('products_household_name_unique')
      .on(table.householdId, sql`lower(${table.name})`)
      .where(sql`${table.deletedAt} is null`),
    index('products_store_id_idx').on(table.storeId),
  ],
);

export const recipes = pgTable(
  'recipes',
  {
    id: id(),
    householdId: uuid('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    portions: integer('portions').notNull(),
    sourceUrl: text('source_url'),
    note: text('note'),
    deletedAt: deletedAt(),
    ...timestamps,
  },
  (table) => [
    check('recipes_name_not_blank', sql`btrim(${table.name}) <> ''`),
    check('recipes_portions_positive', sql`${table.portions} >= 1`),
    check('recipes_source_url_web', sql`${table.sourceUrl} ~* '^https?://'`),
    index('recipes_household_id_idx').on(table.householdId),
  ],
);

export const recipeIngredients = pgTable(
  'recipe_ingredients',
  {
    id: id(),
    recipeId: uuid('recipe_id')
      .notNull()
      .references(() => recipes.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id),
    amount: numeric('amount', { precision: 12, scale: 3, mode: 'number' }),
    unit: unit('unit'),
    position: integer('position').notNull(),
    ...timestamps,
  },
  (table) => [
    check('recipe_ingredients_amount_positive', sql`${table.amount} > 0`),
    check(
      'recipe_ingredients_quantity_complete',
      sql`(${table.amount} is null) = (${table.unit} is null)`,
    ),
    uniqueIndex('recipe_ingredients_recipe_product_unique').on(table.recipeId, table.productId),
    index('recipe_ingredients_product_id_idx').on(table.productId),
  ],
);

const calendarDay = (name: string) => date(name, { mode: 'string' });

export const menus = pgTable(
  'menus',
  {
    id: id(),
    householdId: uuid('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    startDate: calendarDay('start_date').notNull(),
    endDate: calendarDay('end_date').notNull(),
    ...timestamps,
  },
  (table) => [
    check('menus_dates_in_order', sql`${table.endDate} >= ${table.startDate}`),
    index('menus_household_id_idx').on(table.householdId),
  ],
);

export const menuDishes = pgTable(
  'menu_dishes',
  {
    id: id(),
    menuId: uuid('menu_id')
      .notNull()
      .references(() => menus.id, { onDelete: 'cascade' }),
    recipeId: uuid('recipe_id')
      .notNull()
      .references(() => recipes.id),
    portions: integer('portions').notNull(),
    day: calendarDay('day'),
    ...timestamps,
  },
  (table) => [
    check('menu_dishes_portions_positive', sql`${table.portions} >= 1`),
    index('menu_dishes_menu_id_idx').on(table.menuId),
    index('menu_dishes_recipe_id_idx').on(table.recipeId),
  ],
);

export const listGroup = pgEnum('list_group', listGroups);

export const lineStatus = pgEnum('line_status', lineStatuses);

// A need adds up many dishes, so it can have more digits than one typed amount.
const neededAmount = (name: string) => numeric(name, { precision: 18, scale: 3, mode: 'number' });

export const listItems = pgTable(
  'list_items',
  {
    id: id(),
    householdId: uuid('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    menuId: uuid('menu_id')
      .notNull()
      .references(() => menus.id, { onDelete: 'cascade' }),
    productId: uuid('product_id').references(() => products.id),
    name: text('name').notNull(),
    brandNote: text('brand_note'),
    packAmount: numeric('pack_amount', { precision: 12, scale: 3, mode: 'number' }),
    packUnit: unit('pack_unit'),
    needG: neededAmount('need_g'),
    needMl: neededAmount('need_ml'),
    needPcs: neededAmount('need_pcs'),
    needPack: neededAmount('need_pack'),
    customAmount: numeric('custom_amount', { precision: 12, scale: 3, mode: 'number' }),
    customUnit: unit('custom_unit'),
    status: lineStatus('status').default('open').notNull(),
    coveredG: neededAmount('covered_g'),
    coveredMl: neededAmount('covered_ml'),
    coveredPcs: neededAmount('covered_pcs'),
    coveredPack: neededAmount('covered_pack'),
    isNeeded: boolean('is_needed').default(true).notNull(),
    isExtra: boolean('is_extra').default(false).notNull(),
    extraG: neededAmount('extra_g'),
    extraMl: neededAmount('extra_ml'),
    extraPcs: neededAmount('extra_pcs'),
    extraPack: neededAmount('extra_pack'),
    group: listGroup('group').notNull(),
    storeId: uuid('store_id').references(() => stores.id),
    movedGroup: listGroup('moved_group'),
    movedStoreId: uuid('moved_store_id').references(() => stores.id),
    ...timestamps,
  },
  (table) => [
    check(
      'list_items_store_group',
      sql`(${table.group} = 'store') = (${table.storeId} is not null)`,
    ),
    check(
      'list_items_moved_store_group',
      sql`(${table.movedGroup} is not distinct from 'store') = (${table.movedStoreId} is not null)`,
    ),
    check('list_items_name_not_blank', sql`btrim(${table.name}) <> ''`),
    check('list_items_custom_amount_positive', sql`${table.customAmount} > 0`),
    check(
      'list_items_custom_quantity_complete',
      sql`(${table.customAmount} is null) = (${table.customUnit} is null)`,
    ),
    check(
      'list_items_open_uncovered',
      sql`${table.status} <> 'open' or num_nonnulls(${table.coveredG}, ${table.coveredMl}, ${table.coveredPcs}, ${table.coveredPack}) = 0`,
    ),
    check(
      'list_items_extra_amounts',
      sql`${table.isExtra} or num_nonnulls(${table.extraG}, ${table.extraMl}, ${table.extraPcs}, ${table.extraPack}) = 0`,
    ),
    // A one-off item has no product, so nothing calculated or copied from one.
    check(
      'list_items_one_off_fields',
      sql`${table.productId} is not null or (${table.status} <> 'at_home' and ${table.isNeeded} and not ${table.isExtra} and num_nonnulls(${table.needG}, ${table.needMl}, ${table.needPcs}, ${table.needPack}, ${table.coveredG}, ${table.coveredMl}, ${table.coveredPcs}, ${table.coveredPack}, ${table.brandNote}, ${table.packAmount}, ${table.packUnit}) = 0)`,
    ),
    uniqueIndex('list_items_menu_product_open_unique')
      .on(table.menuId, table.productId)
      .where(sql`${table.status} = 'open'`),
    index('list_items_menu_id_idx').on(table.menuId),
    index('list_items_product_id_idx').on(table.productId),
    index('list_items_store_id_idx').on(table.storeId),
    index('list_items_moved_store_id_idx').on(table.movedStoreId),
  ],
);

// People who do not use the app. A member has an email and signs in instead.
export const people = pgTable(
  'people',
  {
    id: id(),
    householdId: uuid('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    ...timestamps,
  },
  (table) => [
    check('people_name_not_blank', sql`btrim(${table.name}) <> ''`),
    index('people_household_id_idx').on(table.householdId),
  ],
);

export const restrictionType = pgEnum('restriction_type', restrictionTypes);

export const restrictions = pgTable(
  'restrictions',
  {
    id: id(),
    householdId: uuid('household_id')
      .notNull()
      .references(() => households.id, { onDelete: 'cascade' }),
    memberId: uuid('member_id').references(() => members.id, { onDelete: 'cascade' }),
    personId: uuid('person_id').references(() => people.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id),
    type: restrictionType('type').notNull(),
    ...timestamps,
  },
  (table) => [
    check('restrictions_one_eater', sql`num_nonnulls(${table.memberId}, ${table.personId}) = 1`),
    uniqueIndex('restrictions_member_product_unique').on(table.memberId, table.productId),
    uniqueIndex('restrictions_person_product_unique').on(table.personId, table.productId),
    index('restrictions_household_id_idx').on(table.householdId),
    index('restrictions_product_id_idx').on(table.productId),
  ],
);

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  accounts: many(accounts),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}));

export const accountsRelations = relations(accounts, ({ one }) => ({
  user: one(users, { fields: [accounts.userId], references: [users.id] }),
}));

export const schema = {
  households,
  users,
  sessions,
  accounts,
  verifications,
  members,
  stores,
  products,
  recipes,
  recipeIngredients,
  menus,
  menuDishes,
  listItems,
  people,
  restrictions,
  usersRelations,
  sessionsRelations,
  accountsRelations,
};
