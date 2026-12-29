import markdownIt from 'markdown-it'

const EXCERPT_LENGTH = 200

const markdown = markdownIt({ linkify: true })

export const toHtml = (body) => markdown.render(body)

export function toExcerpt(body) {
  const tokens = markdown.parse(body, {})
  const paragraphs = tokens.filter((token, index) => tokens[index - 1]?.type === 'paragraph_open')
  return shorten(paragraphs.map(textOf).find(Boolean) ?? '')
}

function textOf(paragraph) {
  return paragraph.children
    .map(({ type, content }) => {
      if (type === 'softbreak' || type === 'hardbreak') return ' '
      return type === 'text' || type === 'code_inline' ? content : ''
    })
    .join('')
    .trim()
}

function shorten(text) {
  if (text.length <= EXCERPT_LENGTH) return text
  const lastSpace = text.lastIndexOf(' ', EXCERPT_LENGTH)
  return `${text.slice(0, lastSpace > 0 ? lastSpace : EXCERPT_LENGTH)}…`
}
