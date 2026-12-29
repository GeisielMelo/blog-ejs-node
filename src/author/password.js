import argon2 from 'argon2'

const COST = { type: argon2.argon2id, memoryCost: 65_536, timeCost: 3, parallelism: 4 }

export async function hashPassword(password) {
  return Buffer.from(await argon2.hash(password, COST)).toString('base64url')
}

export function matchesPassword(password, hash) {
  return argon2.verify(Buffer.from(hash, 'base64url').toString(), password)
}
