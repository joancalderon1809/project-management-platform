// Web Crypto works the same in Node and in the browser.
const encoder = new TextEncoder()
const hex = (bytes: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(bytes as ArrayBuffer)].map((b) => b.toString(16).padStart(2, '0')).join('')
const fromHex = (text: string) => new Uint8Array(text.match(/../g)!.map((pair) => parseInt(pair, 16)))

export const randomToken = () => hex(crypto.getRandomValues(new Uint8Array(32)))
export const sha256 = async (text: string) => hex(await crypto.subtle.digest('SHA-256', encoder.encode(text)))

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256))
}

/** Format: iterations$salt$hash, so the cost can grow without breaking old passwords. */
export async function hashPassword(password: string, iterations = 600_000) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return `${iterations}$${hex(salt)}$${await derive(password, salt, iterations)}`
}

export async function verifyPassword(password: string, stored: string) {
  const [iterations, salt, expected] = stored.split('$')
  const actual = await derive(password, fromHex(salt), Number(iterations))
  let difference = actual.length ^ expected.length
  for (let i = 0; i < actual.length; i++) difference |= actual.charCodeAt(i) ^ expected.charCodeAt(i)
  return difference === 0
}
