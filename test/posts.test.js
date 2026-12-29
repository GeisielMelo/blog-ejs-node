import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { addressFrom } from '../src/posts/address.js'
import { startBlog } from './blog.js'

const DAY = 24 * 60 * 60 * 1000

let blog, visitor, author

beforeEach(async () => {
  blog = await startBlog()
  visitor = blog.visitor
  author = await visitor.signIn()
})

afterEach(() => blog.stop())

async function expectOnListsOnlyWhen(isPublic, title) {
  for (const path of ['/', '/feed.xml']) {
    const page = await visitor.get(path)
    expect(page.status).toBe(200)
    expect(page.text.includes(title)).toBe(isPublic)
  }
}

const titlesIn = (page) => [...page.text.matchAll(/<h2><a [^>]*>([^<]*)</g)].map((match) => match[1])

describe('drafts', () => {
  test('stay hidden from visitors until published', async () => {
    const draft = await author.write('save', 'Secret plans')

    expect((await visitor.get('/posts/secret-plans')).status).toBe(404)
    await expectOnListsOnlyWhen(false, 'Secret plans')

    await author.post(draft, { action: 'publish', title: 'Secret plans', body: 'Now public.' })

    expect((await visitor.get('/posts/secret-plans')).text).toContain('Now public.')
    await expectOnListsOnlyWhen(true, 'Secret plans')
  })

  test('can be saved without text but not published', async () => {
    const draft = await author.write('save', 'Only a title', '')
    expect(draft).toMatch(/^\/author\/posts\/[0-9a-f]{24}$/)

    const refused = await author.post(draft, { action: 'publish', title: 'Only a title', body: ' ' })

    expect(refused.status).toBe(422)
    expect(refused.text).toContain('Write something before publishing.')
    expect((await visitor.get('/posts/only-a-title')).status).toBe(404)
  })

  test('hide a post again, which later returns with its address and date', async () => {
    const post = await author.write('publish', 'First title')
    const before = await visitor.get('/feed.xml')

    await author.post(post, { action: 'unpublish', title: 'First title', body: 'Text' })
    expect((await visitor.get('/posts/first-title')).status).toBe(404)
    await expectOnListsOnlyWhen(false, 'First title')

    blog.advance(DAY)
    await author.post(post, { action: 'publish', title: 'Second title', body: 'Text' })
    const after = await visitor.get('/feed.xml')

    const dateIn = (feed) => feed.text.match(/<pubDate>.*<\/pubDate>/)[0]
    expect((await visitor.get('/posts/first-title')).text).toContain('Second title')
    expect(dateIn(after)).toBe(dateIn(before))
  })
})

describe('editing', () => {
  test('keeps the address when the title changes', async () => {
    const post = await author.write('publish', 'Old name')
    await author.post(post, { action: 'save', title: 'New name', body: 'Changed text' })

    const page = await visitor.get('/posts/old-name')
    expect(page.text).toContain('New name')
    expect(page.text).toContain('Changed text')
    expect((await visitor.get('/posts/new-name')).status).toBe(404)
  })

  test('refuses to empty a published post and keeps what was typed', async () => {
    const post = await author.write('publish', 'Hello', 'Original text')

    const refused = await author.post(post, { action: 'save', title: 'Typed title', body: '' })

    expect(refused.status).toBe(422)
    expect(refused.text).toContain('value="Typed title"')
    expect((await visitor.get('/posts/hello')).text).toContain('Original text')
  })

  test('refuses a post without a title and keeps the text', async () => {
    const refused = await author.post('/author/posts', {
      action: 'publish',
      title: '  ',
      body: 'A long text',
    })

    expect(refused.status).toBe(422)
    expect(refused.text).toContain('A long text')
    expect((await author.get('/author')).text).toContain('No posts yet')
  })

  test('keeps the first line of the text when it is blank', async () => {
    const draft = await author.write('save', 'Spacing', '\n    code')

    expect((await author.get(draft)).text).toContain(
      '<textarea id="body" name="body" rows="16" maxlength="100000">\n\n    code',
    )
  })

  test('deletes a post for good', async () => {
    const post = await author.write('publish', 'Mistake')
    await author.post(`${post}/delete`)

    expect((await visitor.get('/posts/mistake')).status).toBe(404)
    expect((await author.get(post)).status).toBe(404)
  })
})

describe('addresses', () => {
  test('never repeat, even for posts published at the same time', async () => {
    await Promise.all(Array.from({ length: 4 }, () => author.write('publish', 'Same title')))

    for (const address of ['same-title', 'same-title-2', 'same-title-3', 'same-title-4']) {
      expect((await visitor.get(`/posts/${address}`)).status).toBe(200)
    }
  })

  test.each([
    ['Olá, São Paulo!', 'ola-sao-paulo'],
    ['  C# & .NET  ', 'c-net'],
    ['ブログが好き', 'ブログが好き'],
    ['🎉🎉', 'post'],
    [`${'a'.repeat(79)} b`, 'a'.repeat(79)],
  ])('are readable: %s', (title, address) => {
    expect(addressFrom(title)).toBe(address)
  })

  test('work with letters from any language', async () => {
    await author.write('publish', 'ブログが好き')
    const [, link] = (await visitor.get('/')).text.match(/href="(\/posts\/[^"]+)"/)

    expect((await visitor.get(link)).status).toBe(200)
  })
})

describe('pages', () => {
  test('show ten posts each, newest first', async () => {
    for (let number = 1; number <= 10; number++) {
      await author.write('publish', `Post ${number}`)
      blog.advance(1000)
    }
    expect((await visitor.get('/?page=2')).status).toBe(404)
    await author.write('publish', 'Post 11')

    const first = titlesIn(await visitor.get('/'))
    expect(first).toHaveLength(10)
    expect(first[0]).toBe('Post 11')
    expect(titlesIn(await visitor.get('/?page=2'))).toEqual(['Post 1'])
  })

  test.each(['2', '0', '-1', 'abc', '1.5', '99999999999'])('do not exist: %s', async (page) => {
    expect((await visitor.get(`/?page=${page}`)).status).toBe(404)
  })

  test('work before the first post', async () => {
    expect((await visitor.get('/')).text).toContain('Nothing published yet.')
  })
})

describe('text', () => {
  test('is Markdown, and code from the post never runs', async () => {
    await author.write(
      'publish',
      '<script>title</script>',
      '**bold**\n\n<script>alert(1)</script>\n\n[link](javascript:alert(1))',
    )
    const page = await visitor.get('/posts/script-title-script')

    expect(page.text).toContain('<strong>bold</strong>')
    expect(page.text).not.toContain('<script')
    expect(page.text).not.toContain('href="javascript:')
  })

  test('is summed up on the home page without Markdown marks', async () => {
    const long = 'word '.repeat(100)
    await author.write(
      'publish',
      'Long',
      `# Heading\n\n![photo](/a.png)\n\nStarts with **bold** and \`code\`\nthen ${long}`,
    )
    const [, excerpt] = (await visitor.get('/')).text.match(/<\/h2>\s*<p>([^<]*)<\/p>/)

    expect(excerpt).toMatch(/^Starts with bold and code then word .* word…$/)
    expect(excerpt.length).toBeLessThanOrEqual(201)
  })
})

describe('dates', () => {
  test('follow the time zone of the author', async () => {
    blog.advance(DAY / 2 + 60_000)
    await author.write('publish', 'Late at night')
    const inBrazil = await blog.restart({ timeZone: 'America/Sao_Paulo' })

    expect((await visitor.get('/')).text).toContain('>11 May 2100</time>')
    expect((await inBrazil.get('/')).text).toContain('>10 May 2100</time>')
  })
})

describe('feed', () => {
  test('has the latest twenty posts with full addresses', async () => {
    for (let number = 1; number <= 21; number++) {
      await author.write('publish', `Post ${number}`)
      blog.advance(1000)
    }
    const { headers, text } = await visitor.get('/feed.xml')

    expect(headers.get('content-type')).toContain('application/rss+xml')
    expect(text.match(/<item>/g)).toHaveLength(20)
    expect(text).toContain('<link>http://localhost:3000/posts/post-21</link>')
    expect(text).not.toContain('<title>Post 1</title>')
  })

  test('stays valid with special characters', async () => {
    await author.write('publish', 'Tom & Jerry <3\u000b', 'A & B\u0000')
    const { text } = await visitor.get('/feed.xml')

    expect(text).toContain('<title>Tom &amp; Jerry &lt;3</title>')
    expect(text).toContain('<description>A &amp; B</description>')
  })
})
