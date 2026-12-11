import { createTRPCRouter } from '@/trpc/init'
import { listGroupTagsProcedure } from '@/trpc/routers/groups/tags/list.procedure'

export const groupTagsRouter = createTRPCRouter({
  list: listGroupTagsProcedure,
})
