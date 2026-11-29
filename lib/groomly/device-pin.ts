const PIN_ITERATIONS = 120_000
const STORAGE_PREFIX = 'groomly:device-pin:'

type StoredPin = {
  salt: string
  hash: string
  iterations: number
}

export function getDevicePinKey(email: string) {
  return `${STORAGE_PREFIX}${encodeURIComponent(email.trim().toLowerCase())}`
}

function toBase64(bytes: Uint8Array) {
  let binary = ''
  bytes.forEach((byte) => { binary += String.fromCharCode(byte) })
  return window.btoa(binary)
}

function fromBase64(value: string) {
  const binary = window.atob(value)
  return Uint8Array.from(binary, (character) => character.charCodeAt(0))
}

async function derivePinHash(pin: string, salt: Uint8Array, iterations: number) {
  const key = await window.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await window.crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    key,
    256,
  )
  return new Uint8Array(bits)
}

export async function saveDevicePin(email: string, pin: string) {
  if (!/^\d{4}$/.test(pin)) throw new Error('PIN must contain four digits.')

  const salt = window.crypto.getRandomValues(new Uint8Array(16))
  const hash = await derivePinHash(pin, salt, PIN_ITERATIONS)
  const record: StoredPin = {
    salt: toBase64(salt),
    hash: toBase64(hash),
    iterations: PIN_ITERATIONS,
  }
  window.localStorage.setItem(getDevicePinKey(email), JSON.stringify(record))
}

export function getDevicePinRecord(email: string) {
  const storageKey = getDevicePinKey(email)
  const rawRecord = window.localStorage.getItem(storageKey)
  if (!rawRecord) return null

  try {
    const record = JSON.parse(rawRecord) as StoredPin
    if (!record.salt || !record.hash || !Number.isInteger(record.iterations) || record.iterations < 1) {
      window.localStorage.removeItem(storageKey)
      return null
    }

    return {
      storageKey,
      verify: async (pin: string) => {
        if (!/^\d{4}$/.test(pin)) return false
        const candidate = await derivePinHash(pin, fromBase64(record.salt), record.iterations)
        const expected = fromBase64(record.hash)
        if (candidate.length !== expected.length) return false

        let difference = 0
        for (let index = 0; index < candidate.length; index += 1) {
          difference |= candidate[index] ^ expected[index]
        }
        return difference === 0
      },
    }
  } catch {
    window.localStorage.removeItem(storageKey)
    return null
  }
}
