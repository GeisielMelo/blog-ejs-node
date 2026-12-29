import { z } from 'zod'

const TITLE_LENGTH = 150
const BODY_LENGTH = 100_000
const CONTROL_CHARACTERS = /[^\P{Cc}\t\n]/gu

const text = z.string().transform((value) => value.replaceAll('\r\n', '\n').replace(CONTROL_CHARACTERS, ''))
const title = z
  .string()
  .trim()
  .min(1, 'Write a title.')
  .max(TITLE_LENGTH, `Keep the title under ${TITLE_LENGTH} characters.`)
const body = z.string().max(BODY_LENGTH, 'This text is too long for one post.')
const publicBody = body.refine((value) => value.trim(), 'Write something before publishing.')

const draftForm = z.object({ title: text.pipe(title), body: text.pipe(body) })
const publicForm = z.object({ title: text.pipe(title), body: text.pipe(publicBody) })

export function readPostForm(form, isPublic) {
  const result = (isPublic ? publicForm : draftForm).safeParse(form)
  if (result.success) return { content: result.data, problems: [] }
  const content = { title: form?.title ?? '', body: form?.body ?? '' }
  return { content, problems: result.error.issues.map((issue) => issue.message) }
}
