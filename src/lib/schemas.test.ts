import { expenseFormSchema } from './schemas'

function byAmountExpense(amount: string, shares: string[]) {
  return {
    expenseDate: new Date('2026-09-01'),
    title: 'Dinner',
    amount,
    paidBy: 'a',
    splitMode: 'BY_AMOUNT',
    saveDefaultSplittingOptions: false,
    isReimbursement: false,
    paidFor: shares.map((shares, i) => ({ participant: `p${i}`, shares })),
  }
}

function issueMessages(input: unknown): string[] {
  const result = expenseFormSchema.safeParse(input)
  return result.success ? [] : result.error.issues.map((i) => i.message)
}

describe('expenseFormSchema, split by amount', () => {
  it('accepts amounts that add up to the expense amount', () => {
    expect(
      issueMessages(
        byAmountExpense('524.34', [
          '110.11',
          '209.74',
          '104.87',
          '89.14',
          '10.48',
        ]),
      ),
    ).toEqual([])
  })

  it('rejects amounts one cent off', () => {
    expect(
      issueMessages(
        byAmountExpense('524.34', [
          '110.11',
          '209.74',
          '104.87',
          '89.14',
          '10.49',
        ]),
      ),
    ).toEqual(['amountSum'])
  })

  it('sums amounts typed with a decimal comma', () => {
    expect(
      issueMessages(byAmountExpense('100', ['50', '30', '20,00'])),
    ).toEqual([])
  })

  it('reports an emptied amount instead of throwing on it', () => {
    expect(issueMessages(byAmountExpense('100', ['60', '']))).toEqual([
      'noZeroShares',
      'amountSum',
    ])
  })
})

describe('expenseFormSchema tags', () => {
  it('trims tag names and defaults tags to an empty array', () => {
    const withTags = expenseFormSchema.parse({
      ...byAmountExpense('10', ['10']),
      tags: ['  Food  '],
    })
    const withoutTags = expenseFormSchema.parse(byAmountExpense('10', ['10']))

    expect(withTags.tags).toEqual(['Food'])
    expect(withoutTags.tags).toEqual([])
  })

  it('rejects empty names, names over 40 characters, and more than 20 tags', () => {
    expect(
      issueMessages({
        ...byAmountExpense('10', ['10']),
        tags: ['', 'x'.repeat(41)],
      }),
    ).toEqual(['tagNameRequired', 'tagNameTooLong'])
    expect(
      issueMessages({
        ...byAmountExpense('10', ['10']),
        tags: Array.from({ length: 21 }, (_, index) => `tag-${index}`),
      }),
    ).toContain('tooManyTags')
  })

  it('rejects duplicate names regardless of case or surrounding whitespace', () => {
    expect(
      issueMessages({
        ...byAmountExpense('10', ['10']),
        tags: [' Dinner ', 'dinner'],
      }),
    ).toContain('duplicateTag')
  })
})
