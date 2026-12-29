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
    MONGO_URL: z.url({ protocol: /^mongodb(\+srv)?$/ }),
    SITE_URL: z.url({ protocol: /^https?$/ }),
    TIME_ZONE: z.string().refine(isTimeZone, 'Use a name such as America/Sao_Paulo').default('UTC'),
    PROXIES: z.coerce.number().int().nonnegative().default(0),
    BLOG_TITLE: z.string().min(1),
    BLOG_DESCRIPTION: z.string().default(''),
    AUTHOR_NAME: z.string().min(1),
    AUTHOR_PASSWORD_HASH: z.base64url('Create one with "npm run hash-password"').min(1),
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
  const result = schema.safeParse(env)
  if (!result.success) throw new Error(`Invalid settings:\n${z.prettifyError(result.error)}`)
  return result.data
}
