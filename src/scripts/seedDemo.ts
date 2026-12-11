import 'dotenv/config'
import { prisma } from '@/lib/prisma'

const groupId = 'final-demo'
const participants = [
  { id: 'final-demo-alex', name: 'Alex' },
  { id: 'final-demo-jamie', name: 'Jamie' },
  { id: 'final-demo-taylor', name: 'Taylor' },
]

const expenses = [
  {
    id: 'final-demo-dinner',
    title: 'Welcome dinner',
    amount: 9600,
    expenseDate: new Date('2026-12-01T00:00:00.000Z'),
    paidById: 'final-demo-alex',
    tags: ['Food', 'Trip'],
  },
  {
    id: 'final-demo-train',
    title: 'Train tickets',
    amount: 7200,
    expenseDate: new Date('2026-12-02T00:00:00.000Z'),
    paidById: 'final-demo-jamie',
    tags: ['Travel'],
  },
  {
    id: 'final-demo-groceries',
    title: 'Breakfast groceries',
    amount: 3150,
    expenseDate: new Date('2026-12-03T00:00:00.000Z'),
    paidById: 'final-demo-taylor',
    tags: ['Food'],
  },
]

function tagRelations(names: string[]) {
  return {
    create: names.map((name) => ({
      tag: {
        connectOrCreate: {
          where: {
            groupId_normalizedName: {
              groupId,
              normalizedName: name.toLowerCase(),
            },
          },
          create: {
            id: `final-demo-tag-${name.toLowerCase()}`,
            name,
            normalizedName: name.toLowerCase(),
            group: { connect: { id: groupId } },
          },
        },
      },
    })),
  }
}

async function main() {
  await prisma.$transaction(async (transaction) => {
    await transaction.group.upsert({
      where: { id: groupId },
      create: {
        id: groupId,
        name: 'Expense Tags Demo',
        currency: '$',
        currencyCode: 'USD',
      },
      update: {
        name: 'Expense Tags Demo',
        currency: '$',
        currencyCode: 'USD',
      },
    })

    for (const participant of participants) {
      await transaction.participant.upsert({
        where: { id: participant.id },
        create: { ...participant, groupId },
        update: { name: participant.name, groupId },
      })
    }

    for (const expense of expenses) {
      const { tags, ...expenseData } = expense
      await transaction.expenseTag.deleteMany({
        where: { expenseId: expense.id },
      })
      await transaction.expensePaidFor.deleteMany({
        where: { expenseId: expense.id },
      })
      await transaction.expense.upsert({
        where: { id: expense.id },
        create: {
          ...expenseData,
          groupId,
          paidFor: {
            createMany: {
              data: participants.map(({ id }) => ({
                participantId: id,
                shares: 1,
              })),
            },
          },
          tags: tagRelations(tags),
        },
        update: {
          ...expenseData,
          groupId,
          paidFor: {
            createMany: {
              data: participants.map(({ id }) => ({
                participantId: id,
                shares: 1,
              })),
            },
          },
          tags: tagRelations(tags),
        },
      })
    }
  })

  console.log('Demo group final-demo is ready.')
}

main()
  .catch((error: unknown) => {
    console.error('Failed to seed demo group:', error)
    process.exitCode = 1
  })
  .finally(async () => prisma.$disconnect())
