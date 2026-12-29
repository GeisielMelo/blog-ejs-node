import { z } from 'zod'

const isTimeZone = (name) => {
  try {
    return Boolean(new Intl.DateTimeFormat('en', { timeZone: name }))
  } catch {
    return false
  }
}

const schema = z
  .object({
    PORT: z.coerce.number().int().default(3000),
    MONGO_URL: z.url({ protocol: /^mongodb(\+srv)?$/ }).default('mongodb://localhost:27018/blog'),
    SITE_URL: z.url({ protocol: /^https?$/ }).default('http://localhost:3000'),
    TIME_ZONE: z.string().refine(isTimeZone, 'Use a name such as America/Sao_Paulo').default('UTC'),
    PROXIES: z.coerce.number().int().nonnegative().default(0),
    BLOG_TITLE: z.string().default('Daily Journal'),
    BLOG_DESCRIPTION: z.string().default(''),
    AUTHOR_NAME: z.string().default('the author'),
    AUTHOR_PASSWORD_HASH: z.base64url('Create one with "npm run hash-password"'),
  })
  .transform((env) => ({
    port: env.PORT,
    mongoUrl: env.MONGO_URL,
    siteUrl: new URL(env.SITE_URL).origin,
    timeZone: env.TIME_ZONE,
    proxies: env.PROXIES,
    blog: { title: env.BLOG_TITLE, description: env.BLOG_DESCRIPTION, author: env.AUTHOR_NAME },
    passwordHash: env.AUTHOR_PASSWORD_HASH,
  }))

export function loadSettings(env) {
  const filled = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== ''))
  const result = schema.safeParse(filled)
  if (!result.success) throw new Error(`Invalid settings:\n${z.prettifyError(result.error)}`)
  return result.data
}
