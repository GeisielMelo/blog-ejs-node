import { createInterface } from 'node:readline/promises'
import { hashPassword } from './password.js'

const MIN_LENGTH = 12

const terminal = createInterface({ input: process.stdin, output: process.stderr })
const password = await terminal.question('New password: ')
terminal.close()

if (password.length < MIN_LENGTH) {
  console.error(`Use at least ${MIN_LENGTH} characters.`)
  process.exitCode = 1
} else {
  console.log(`AUTHOR_PASSWORD_HASH=${await hashPassword(password)}`)
}
