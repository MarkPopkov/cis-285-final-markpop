# Data model summary

The schema models groups and their participants, expenses, and activity. Expenses may optionally reference a category and a recurrence link, and may have document records. `ExpensePaidFor` is the join model connecting expenses to participants with per-participant shares; its `(expenseId, participantId)` pair is the composite primary key. The three enums describe split modes, recurrence rules, and activity types.

The associations show required group ownership for participants, expenses, and activities; each expense has one payer and can be split among many participants. Category and document references are optional, while a recurring link must reference one expense and is unique per current-frame expense. Nullable `Activity.participantId` and `expenseId` remain scalar fields because the schema declares no relations for them.
