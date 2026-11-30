export type GroomlyAppId = 'intelligence' | 'studio' | 'care' | 'market' | 'connect'

export type GroomlyApp = {
  id: GroomlyAppId
  iconId: string
  name: string
  tagline: string
  description: string
  group: string
  accent: 'sage' | 'forest' | 'clay'
  features: string[]
}

export const groomlyApps: GroomlyApp[] = [
  {
    id: 'intelligence',
    iconId: 'groomly-360',
    name: 'Groomly Intelligence',
    tagline: 'Understand your personal-care baseline.',
    description: 'On-device face landmarks, visible head-hair segmentation, careful appearance notes and a private progress journal. Scan outputs are estimates, not diagnoses or verified growth measurements.',
    group: 'Your five Groomly apps',
    accent: 'forest',
    features: ['On-device face and hair analysis', 'Skin, hair and beard notes', 'Visual progress journal'],
  },
  {
    id: 'studio',
    iconId: 'style-studio',
    name: 'Groomly Studio',
    tagline: 'Collect ideas for your next look.',
    description: 'Keep hairstyle and beard references, personal appearance notes and inspiration together. Virtual try-on is not available until a validated preview model is connected.',
    group: 'Your five Groomly apps',
    accent: 'clay',
    features: ['Hair and beard inspiration board', 'Personal style notes', 'Reference links'],
  },
  {
    id: 'care',
    iconId: 'routine',
    name: 'Groomly Care',
    tagline: 'Build care into your own rhythm.',
    description: 'Create repeatable routines, self-reported 7/30/60/90-day programmes, educational guides and a personal library of YouTube learning videos.',
    group: 'Your five Groomly apps',
    accent: 'sage',
    features: ['Routine check-ins and programmes', 'Growth Academy guides', 'Saved YouTube learning videos'],
  },
  {
    id: 'market',
    iconId: 'market',
    name: 'Groomly Market',
    tagline: 'Make thoughtful choices with your own numbers.',
    description: 'Compare products you enter, record your own prices and reviews, and set a grooming budget. No unverified catalogues, retailer inventory or price claims are shown.',
    group: 'Your five Groomly apps',
    accent: 'sage',
    features: ['Personal product comparisons', 'User-entered prices and reviews', 'Budget tracking'],
  },
  {
    id: 'connect',
    iconId: 'connect',
    name: 'Groomly Connect',
    tagline: 'Keep your grooming connections in one place.',
    description: 'Maintain a device-local professional directory and private progress notes. Public profiles, discussions, sharing and multi-person challenges need a shared service and are not enabled in local-only mode.',
    group: 'Your five Groomly apps',
    accent: 'clay',
    features: ['User-managed professional directory', 'Private progress notes', 'Exportable personal records'],
  },
]

const legacyAppIds: Record<string, GroomlyAppId> = {
  hair: 'intelligence',
  beard: 'intelligence',
  skin: 'intelligence',
  'body-care': 'care',
  'smile-care': 'care',
  'nail-care': 'care',
  scent: 'studio',
  'style-studio': 'studio',
  'style-finder': 'studio',
  routine: 'care',
  academy: 'care',
  challenges: 'care',
  budget: 'market',
  market: 'market',
  connect: 'connect',
  ai: 'intelligence',
  'groomly-360': 'intelligence',
}

export function getLegacyGroomlyAppIds(): string[] {
  return Object.keys(legacyAppIds)
}

export function normalizeGroomlyAppId(id: string): GroomlyAppId | null {
  if (id in legacyAppIds) return legacyAppIds[id]
  return groomlyApps.some((app) => app.id === id) ? (id as GroomlyAppId) : null
}

export function getGroomlyApp(id: string): GroomlyApp | undefined {
  const canonicalId = normalizeGroomlyAppId(id)
  return canonicalId ? groomlyApps.find((app) => app.id === canonicalId) : undefined
}
