/** Random id for idempotency keys. crypto.randomUUID is missing on plain http, so build it from getRandomValues. */
export function newKey(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
}
