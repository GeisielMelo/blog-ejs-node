import { expect, test } from 'vitest'
import { loadSettings } from '../src/settings.js'

test('settings left empty use the defaults, except for the password', () => {
  const empty = { AUTHOR_NAME: '', BLOG_TITLE: '', SITE_URL: '', TIME_ZONE: '', PROXIES: '' }

  expect(loadSettings({ ...empty, AUTHOR_PASSWORD_HASH: 'aGFzaA' })).toMatchObject({
    siteUrl: 'http://localhost:3000',
    timeZone: 'UTC',
    proxies: 0,
    blog: { title: 'Daily Journal', author: 'the author' },
  })
  expect(() => loadSettings({ ...empty, AUTHOR_PASSWORD_HASH: '' })).toThrow('npm run hash-password')
})

test('a wrong setting stops the blog and says which one', () => {
  expect(() => loadSettings({ AUTHOR_PASSWORD_HASH: 'aGFzaA', TIME_ZONE: 'Brazil/Nowhere' })).toThrow(
    'TIME_ZONE',
  )
})
