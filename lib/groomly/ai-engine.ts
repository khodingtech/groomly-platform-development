import type { GroomlyAppId } from '@/lib/groomly/apps'
import { compareFrontScans, type FrontScanComparison } from '@/lib/scanning/comparison-engine'
import { getGroomingFocus, getScans, type ScanRecord } from '@/lib/local/database'
import { getGroomlyProfile } from '@/lib/local/profile'
import { getWorkspaceEntries, type WorkspaceEntry } from '@/lib/local/workspace'

export type GroomlyAIContext = {
  profile: { displayName: string; focusArea: string }
  focus: string
  scans: Awaited<ReturnType<typeof getScans>>
  entries: WorkspaceEntry[]
}

export type GroomlyKnowledgeCard = { id: string; title: string; detail: string; topics: string[]; sourceLabel: string; sourceUrl?: string }

export const groomlyKnowledge: GroomlyKnowledgeCard[] = [
  { id: 'routine-basics', title: 'Start with a routine you can repeat', detail: 'Choose a few steps that fit your day. Follow each product label and record your own experience; Groomly does not infer a medical effect.', topics: ['routine', 'care', 'consistency'], sourceLabel: 'Groomly general education' },
  { id: 'product-notes', title: 'Keep product notes specific', detail: 'Save the product name, the date you tried it, and your own observations. Separate your experience from claims made by a seller.', topics: ['product', 'market', 'ingredients'], sourceLabel: 'Groomly general education' },
  { id: 'visual-journal', title: 'Compare photos thoughtfully', detail: 'For a useful visual record, try to keep lighting, distance, camera angle and grooming state similar. A photo is not a verified measurement of growth.', topics: ['scan', 'progress', 'hair', 'beard'], sourceLabel: 'Groomly scan limitations' },
  { id: 'professional-care', title: 'Know when to ask a professional', detail: 'Persistent discomfort, sudden changes or a concern about your health are reasons to ask a qualified professional. Groomly is not a diagnostic service.', topics: ['skin', 'hair', 'professional', 'health'], sourceLabel: 'General safety guidance' },
  { id: 'personal-goals', title: 'Make progress self-reported', detail: 'Set a goal that matters to you, then record check-ins honestly. Groomly does not infer completion or predict biological outcomes.', topics: ['goals', 'challenge', 'progress'], sourceLabel: 'Groomly general education' },
]

export async function getGroomlyAIContext(): Promise<GroomlyAIContext> {
  const [profile, focus, scans, entries] = await Promise.all([getGroomlyProfile(), getGroomingFocus(), getScans(), getWorkspaceEntries()])
  return { profile, focus, scans, entries }
}

export function searchGroomlyKnowledge(query: string): GroomlyKnowledgeCard[] {
  const terms = query.toLocaleLowerCase().split(/\s+/).filter((term) => term.length > 1)
  if (!terms.length) return groomlyKnowledge
  return groomlyKnowledge
    .map((card) => ({ card, score: terms.reduce((score, term) => score + Number(`${card.title} ${card.detail} ${card.topics.join(' ')}`.toLocaleLowerCase().includes(term)), 0) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ card }) => card)
}

export function buildContextualRecommendations(appId: GroomlyAppId, context: GroomlyAIContext): string[] {
  const entries = context.entries
  switch (appId) {
    case 'intelligence':
      return context.scans.length ? [`Your current scan focus is ${context.focus}. Compare saved images only when capture conditions are similar; values remain visual estimates.`] : ['Start with an optional scan if you want a private visual baseline. No scan is required to use Groomly.']
    case 'studio':
      return context.profile.focusArea ? [`Your saved personal-care focus is “${context.profile.focusArea}.” Use it as a note when collecting style ideas; virtual try-on is not enabled.`] : entries.some((entry) => entry.appId === 'studio') ? ['Use your saved style notes as a personal inspiration board; virtual try-on is not enabled.'] : ['Save a style reference you already trust. Groomly does not fetch or endorse external appearance claims.']
    case 'care':
      return context.profile.focusArea ? [`Your saved focus—“${context.profile.focusArea}”—is a preference you entered, not an AI assessment.`] : entries.some((entry) => entry.appId === 'care' && entry.cadence) ? ['Your routine and check-ins come from your own saved entries. Adjust them to suit your preferences.'] : ['Add a simple routine step, then record check-ins when you choose.']
    case 'market':
      return entries.some((entry) => entry.appId === 'market' && entry.entryType === 'product') ? ['Compare only the product details and prices you entered; they are not verified against retailers.'] : ['Add a product you are considering and record its price from a source you trust.']
    case 'connect':
      return ['Directory details are entered by you and stay on this device. Groomly does not verify professionals or share profiles.']
  }
}

export function compareGroomlyProgress(scans: ScanRecord[]): FrontScanComparison | null {
  if (scans.length < 2) return null
  return compareFrontScans(scans[0], scans[1])
}

export const groomlyAICapabilities = [
  'Face landmarks are produced by the on-device MediaPipe face-landmarker model.',
  'Visible head-hair masks use the on-device MediaPipe hair-segmentation model.',
  'Lower-face hair values are image-texture proxies, not validated hair-density measurements.',
  'Knowledge lookup and app recommendations are deterministic rules over your own local context.',
  'Two saved scans can be compared with explicit warnings; differences are not proof of biological growth.',
  'No diagnosis, generative answer, model-training upload or cross-user learning is performed.'
]
