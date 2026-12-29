<p align="center">
  <img alt="" src="public/icon.svg" width="56" />
</p>
<h1 align="center">Daily Journal</h1>
<p align="center">
  A blog for one author: write in Markdown, keep drafts private and publish when they're ready.
</p>
<p align="center">
  <a href="https://geisiel.com"><b>Portfolio</b></a>
</p>

<p align="center">
  <img alt="The home page, with the date, title and first lines of each post" src="docs/home.png" width="720" />
</p>

## What you see

- **Home:** ten posts per page, newest first.
- **Post:** the full text, at an address made from its title.
- **RSS:** the latest 20 posts at `/feed.xml`, for people who follow blogs in a reader.
- **Author area:** a list of every post and draft, and the page where you write.

<p align="center">
  <img alt="The page where the author edits a post" src="docs/editor.png" width="720" />
</p>

## How it works

- **Addresses don't change:** a post gets its address the first time it's published. You can rename it, or move it to drafts and publish it again, and old links keep working. If two posts have the same title, the second address ends in `-2`.
- **Drafts:** only the author can open them. A draft can be saved without text, but not published.
- **HTML in posts:** it appears as text and never runs.
- **Sign-in:** the settings hold only an Argon2id hash of the author's password. After 5 wrong passwords, a visitor has to wait up to 15 minutes to try again. A session ends after 30 days without a visit, and changing the password ends all of them.
- **No JavaScript in the browser:** the server builds every page, so the whole blog works with scripts turned off.

## Limits

There are no comments, and images have to be online already, because the blog doesn't store files. To go online, it needs an HTTPS proxy in front of it.

## Tech stack

- **Express** and **EJS** for the pages
- **MongoDB** for the posts and sessions
- **markdown-it** to turn Markdown into HTML
- **Vitest**, testing the whole blog against a real MongoDB

## Running it

With Docker:

```bash
git clone https://github.com/GeisielMelo/blog-ejs-node.git
cd blog-ejs-node
docker compose up
```

The blog opens at http://localhost:3000. Sign in at http://localhost:3000/sign-in with the password `local-author-password`, which is public, so change it before going online.

To change it, install [Node.js 24](https://nodejs.org) or newer and create the hash of your own password:

```bash
npm install
npm run hash-password
```

Copy `.env.example` to `.env`, replace the `AUTHOR_PASSWORD_HASH` line with the one it printed, and change any other setting you want. Then run `docker compose up` again.

| Setting | What it is | Without it |
| --- | --- | --- |
| `AUTHOR_PASSWORD_HASH` | The hash of your password | The public password above |
| `AUTHOR_NAME` | Your name, at the bottom of every page | the author |
| `BLOG_TITLE` | The name of the blog | Daily Journal |
| `BLOG_DESCRIPTION` | A sentence at the top of the home page | Nothing |
| `SITE_URL` | The public address, used in the RSS feed. With `https`, the sign-in cookie only travels over HTTPS | http://localhost:3000 |
| `TIME_ZONE` | The time zone of the dates, such as `America/Sao_Paulo` | UTC |
| `PROXIES` | How many proxies are in front of the blog, so it can tell visitors apart | 0 |

To work on the code, set the password hash in `.env` first, because the public password only exists in Docker. These commands start the database and a blog that restarts whenever you change a file:

```bash
docker compose up -d mongo
npm run dev
```

`npm test` runs the tests and needs the same database.

## License

[MIT](LICENSE)
