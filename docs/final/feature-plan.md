# Feature plan: Expense tags

## 1. Existing system (Part A)

**Architecture.** The current component overview is in [architecture.puml](../../design/final/architecture.puml), with its explanation in [architecture.md](../../design/final/architecture.md). Next.js pages render the group and expense UI; browser components use the typed tRPC client and TanStack Query, which sends requests through `/api/trpc` to `src/trpc/routers`. Procedures call shared operations in `src/lib/`, and `src/lib/prisma.ts` connects those operations to PostgreSQL through Prisma's PostgreSQL adapter.

**Data model.** The current Prisma model diagram is in [data-model.puml](../../design/final/data-model.puml), with its summary in [data-model.md](../../design/final/data-model.md). `Group` owns participants, expenses, and activity; an expense has a payer and may have split rows (`ExpensePaidFor`), documents, a category, and a recurring-expense link. This feature will add group-owned reusable `Tag` records and `ExpenseTag` join rows linking tags to expenses.

**Request trace: add an expense.** The create page uses `src/app/groups/[groupId]/expenses/create-expense-form.tsx` and the shared `src/app/groups/[groupId]/expenses/expense-form.tsx`. On submit, the form calls `groups.expenses.create`; the request enters through `src/app/api/trpc/[trpc]/route.ts` and reaches `src/trpc/routers/groups/expenses/create.procedure.ts`, which validates with `expenseFormSchema` from `src/lib/schemas.ts`. The procedure calls `createExpense` in `src/lib/api.ts`, which checks the group and participants, records activity, and writes the expense through Prisma. The response returns to the form, which invalidates expense and stats queries and navigates to the group.

## 2. Existing code I will change

| File | Current role | Planned change |
| --- | --- | --- |
| `prisma/schema.prisma` | Defines the PostgreSQL-backed Prisma models. | Add `Group.tags`, `Expense.tags`, a group-scoped `Tag` model, and an `ExpenseTag` join model with cascading relations and indexes/uniqueness constraints. |
| `src/lib/schemas.ts` | Defines and transforms group and expense form inputs. | Add bounded tag-name input validation, trimming, and case-insensitive duplicate detection for the expense form. |
| `src/lib/api.ts` | Implements expense and group data operations. | Resolve or create tags within the expense's group, save or replace join rows on expense create/update, return tags with expense data, list group tags, and filter paginated expenses by selected tag IDs. |
| `src/trpc/routers/groups/index.ts` | Composes the group tRPC router. | Register the new `groups.tags` router. |
| `src/trpc/routers/groups/expenses/list.procedure.ts` | Validates and executes paginated expense-list queries. | Accept an optional bounded array of tag IDs and pass it to the shared list operation. |
| `src/app/groups/[groupId]/expenses/expense-form.tsx` | Shared create/edit expense form. | Add a tag selector, initialize it from an existing expense, and submit the selected tag names. |
| `src/app/groups/[groupId]/expenses/create-expense-form.tsx` | Loads create-form data and submits the create mutation. | Load group tag suggestions and pass them to the shared form. |
| `src/app/groups/[groupId]/expenses/edit-expense-form.tsx` | Loads expense data and submits the update mutation. | Load group tag suggestions and pass them to the shared form. |
| `src/app/groups/[groupId]/expenses/expense-card.tsx` | Renders an expense in the list. | Display its tag names as compact, accessible badges. |
| `src/app/groups/[groupId]/expenses/expense-list.tsx` | Manages search, infinite pagination, and expense cards. | Add a multi-select tag filter and include its selected IDs in the paginated tRPC query. Keep existing text search and date grouping. |
| `messages/*.json` | Holds localized UI messages. | Add translated labels, prompts, and empty/error states for tag entry and filtering in each supported locale. |
| `src/lib/api.test.ts` | Tests shared database operations. | Cover tag creation/reuse, create/update association replacement, group isolation, and tag-filtered list results. |
| `src/lib/schemas.test.ts` | Tests shared input schemas. | Cover trimming, length/empty-input limits, and duplicate tag validation. |

New implementation files will include a `groups.tags.list` tRPC procedure and router under `src/trpc/routers/groups/tags/`, plus focused tests for listing tags and filtering. Generate the Prisma migration as `add_expense_tags`; the migration file will be created under `prisma/migrations/`.

## 3. Requirements

### Functional requirements

- **FR-01 — Assign tags.** Users can select existing group tags or enter new ones while creating or editing an expense. Tag names are trimmed, non-empty, at most 40 characters, and limited to 20 tags per expense; duplicate names are rejected case-insensitively.
  - **Acceptance:** Given an expense form, when the user saves it with valid tags, then those tags are attached to the expense and are available for reuse in that group.
- **FR-02 — View tags.** Every expense card displays the expense's assigned tags; expenses without tags remain valid and display no tag badges.
  - **Acceptance:** Given a saved expense with tags, when its card is rendered, then each assigned tag is visible and distinguishable from the title and category.
- **FR-03 — Filter by tags.** Users can filter the expense list by one or more tags. Multiple selected tags use OR matching (an expense with any selected tag is included); the tag filter combines with existing title/notes search using AND. Clearing the selection restores the unfiltered list.
  - **Acceptance:** Given a group with tagged and untagged expenses, when one or more tag filters are selected, then only matching expenses are returned across all pages, while existing search and date ordering continue to work.
- **FR-04 — Keep tags group-scoped.** Tags are reusable within their group only; expense create/update and list operations must not attach or expose another group's tags.
  - **Acceptance:** Given two groups with tags, when an expense in one group is saved or filtered, then a tag belonging only to the other group is rejected or produces no matches.

### Nonfunctional requirement

- **NFR-01 — Preserve existing behavior.** Existing expenses migrate with no tags, and expense creation, editing, search, ordering, and infinite pagination continue to work when no tags are selected. Tag filtering must be applied in the database query before pagination.

### Out of scope

- Global tags shared across groups, tag colors, a separate tag-management page, bulk-tagging, and tag-based reports or exports.
- Changing how expense categories work or changing expense sharing/balance calculations.

## 4. Design

### Database

Add a group-scoped `Tag` model with `id`, `groupId`, `name`, and `normalizedName`; relate it to `Group`, and add a unique constraint on `(groupId, normalizedName)`. Normalize the trimmed name to lowercase for uniqueness while retaining the first display spelling in `name`. Add `ExpenseTag` with `expenseId` and `tagId`, a composite primary key on both fields, cascading relations to `Expense` and `Tag`, and an index supporting lookups by `tagId`. Add the reverse `tags` relations to `Group` and `Expense`. The `add_expense_tags` migration must preserve existing expenses and create no tag associations for them.

### API

- Extend `expenseFormSchema` with an optional tag-name array (default empty), enforcing the requirements above.
- Extend the existing create and update expense operations to resolve tags by the group's normalized name and write the join rows with the expense. On update, replace the expense's associations with the submitted selection. Use nested Prisma writes or a transaction so partially saved tag associations are not left behind.
- Add `groups.tags.list({ groupId })` to provide tag suggestions and filter options for that group.
- Extend `groups.expenses.list` with optional `tagIds`. Validate the IDs and scope them to the requested group. In `getGroupExpenses`, add the tag condition to the database `where` clause before `skip`/`take`, preserve the existing text filter, and include tag IDs/names in results. Multiple IDs use OR semantics.

### UI

- The create and edit expense pages share `expense-form.tsx`; add a reusable tag-entry control there, backed by group tag suggestions. Existing selections populate when editing, and removing a selected tag detaches it on save.
- Render assigned tag badges in `expense-card.tsx`.
- Add a multi-select tag filter in `expense-list.tsx`. Reset pagination when the search text or selected tags change, and keep the selection in the query key so TanStack Query caches each result set correctly.
- Add localized text for all supported locales.

### Sequence diagram

See [sequence.puml](../../design/final/sequence.puml). It traces tag assignment during create/edit through the tRPC procedure and Prisma writes, and tag filtering through the paginated list query.

## Test results

| Requirement | Test | Pass/fail |
| --- | --- | --- |
| Tag validation and duplicate handling | `src/lib/schemas.test.ts` via `npm test` | Pass |
| Tag creation, reuse, replacement, group-scoped filtering, and paginated query | `src/lib/api.test.ts` via `npm test` | Pass |
| Database schema and migration | `prisma migrate dev` generated and applied `20261210201748_add_expense_tags` | Pass |
| Idempotent demo data | Ran `npm run seed:demo` twice; both runs completed | Pass |
| Complete unit test suite | `npm test` — 42 suites, 526 tests | Pass |
| Type safety | `npm run check-types` | Pass |
| Repository formatting check | `npm run check-formatting` reports existing formatting issues in `src/AI_LOG.md` and `src/plan_outline.md`; neither file was changed for this feature | Fail (pre-existing) |
