import { toExcerpt, toHtml } from './markdown.js'

export function renderPost(response, post, { preview = false } = {}) {
  response.render('post', {
    title: post.title,
    description: toExcerpt(post.body),
    html: toHtml(post.body),
    post,
    preview,
  })
}
