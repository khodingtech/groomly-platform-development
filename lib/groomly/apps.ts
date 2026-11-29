export type GroomlyApp = {
  id: string
  name: string
  tagline: string
  description: string
  status: 'ready' | 'limited' | 'planned'
  group: string
  kind: 'tracker' | 'routine' | 'dashboard' | 'budget' | 'catalog' | 'directory' | 'assistant' | 'learning' | 'challenge' | 'profile'
  prompt: string
  accent: string
}

export const groomlyApps: GroomlyApp[] = [
  { id: 'hair', name: 'Hair Intelligence', tagline: 'Care for your hair, your way.', description: 'Build a hair profile, plan wash days and record the products and styles that work for you.', status: 'ready', group: 'Personal care', kind: 'tracker', prompt: 'Add a hair note, product, routine step or style idea', accent: 'sage' },
  { id: 'beard', name: 'Beard Intelligence', tagline: 'A considered beard routine.', description: 'Keep beard-care notes, trimming plans and style ideas together. Growth observations are journal entries, not measurements.', status: 'ready', group: 'Personal care', kind: 'tracker', prompt: 'Add a beard-care note, trim plan or style idea', accent: 'forest' },
  { id: 'skin', name: 'Skin Intelligence', tagline: 'A routine that respects your skin.', description: 'Record products, ingredients to look up and AM or PM routine steps. Groomly does not diagnose skin conditions.', status: 'ready', group: 'Personal care', kind: 'tracker', prompt: 'Add a skincare product, ingredient note or routine step', accent: 'clay' },
  { id: 'body-care', name: 'Body Care', tagline: 'Everyday care, made consistent.', description: 'Save body-care and hygiene habits in one private, device-local list.', status: 'ready', group: 'Personal care', kind: 'routine', prompt: 'Add a body-care routine step', accent: 'sage' },
  { id: 'smile-care', name: 'Smile Care', tagline: 'Make the small habits stick.', description: 'Track brushing, flossing and dental-care reminders. Educational only; not a dental assessment.', status: 'ready', group: 'Personal care', kind: 'routine', prompt: 'Add a smile-care reminder or routine step', accent: 'clay' },
  { id: 'nail-care', name: 'Nail Care', tagline: 'Thoughtful care, from tip to toe.', description: 'Keep nail-maintenance notes and manicure or pedicure ideas together.', status: 'ready', group: 'Personal care', kind: 'tracker', prompt: 'Add a nail-care note or manicure idea', accent: 'sage' },
  { id: 'scent', name: 'Scent Intelligence', tagline: 'Remember the scents you love.', description: 'Build a personal fragrance wardrobe with notes you choose to save.', status: 'ready', group: 'Personal care', kind: 'tracker', prompt: 'Add a fragrance to your collection', accent: 'forest' },
  { id: 'style-studio', name: 'Style Studio', tagline: 'Make more of what you own.', description: 'Save wardrobe pieces and outfit ideas for easier planning.', status: 'ready', group: 'Style & discovery', kind: 'tracker', prompt: 'Add a wardrobe piece or outfit idea', accent: 'clay' },
  { id: 'style-finder', name: 'Style Finder', tagline: 'Keep inspiration close.', description: 'Save hairstyle, beard, nail and fashion references as notes. No image search service is connected.', status: 'limited', group: 'Style & discovery', kind: 'tracker', prompt: 'Describe a style reference to remember', accent: 'forest' },
  { id: 'routine', name: 'Groomly Routine', tagline: 'A rhythm for the things you do.', description: 'Create and check off daily, weekly and monthly grooming habits.', status: 'ready', group: 'Your Groomly', kind: 'routine', prompt: 'Add a routine step', accent: 'sage' },
  { id: 'groomly-360', name: 'Groomly 360', tagline: 'Your personal-care overview.', description: 'See local activity, routines and goals across your Groomly workspace.', status: 'ready', group: 'Your Groomly', kind: 'dashboard', prompt: 'Add a goal or check-in note', accent: 'forest' },
  { id: 'budget', name: 'Groomly Budget', tagline: 'Care with a clear budget.', description: 'Record grooming expenses in ZAR and compare spending with your monthly target.', status: 'ready', group: 'Your Groomly', kind: 'budget', prompt: 'Expense description', accent: 'clay' },
  { id: 'market', name: 'Groomly Market', tagline: 'A place to compare, when connected.', description: 'Product discovery and live prices are not connected yet. Add personal wish-list notes; no products or prices are fabricated.', status: 'limited', group: 'Discover', kind: 'catalog', prompt: 'Add a product to your private wish list', accent: 'sage' },
  { id: 'connect', name: 'Groomly Connect', tagline: 'Find your next grooming professional.', description: 'Provider discovery is not connected yet. This space stores your own notes only; no providers are listed or implied.', status: 'limited', group: 'Discover', kind: 'directory', prompt: 'Add a note about a provider you are looking for', accent: 'clay' },
  { id: 'ai', name: 'Groomly AI', tagline: 'A thoughtful companion for your routine.', description: 'No AI service is connected. Review a transparent summary of your own local entries; it is not generated advice.', status: 'limited', group: 'Discover', kind: 'assistant', prompt: 'Ask about your saved Groomly notes', accent: 'forest' },
  { id: 'academy', name: 'Groomly Academy', tagline: 'Learn the why behind the routine.', description: 'Browse concise, general grooming education. Content is informational, not medical advice.', status: 'limited', group: 'Discover', kind: 'learning', prompt: 'Search learning topics', accent: 'sage' },
  { id: 'challenges', name: 'Groomly Challenges', tagline: 'Small commitments, kept your way.', description: 'Start a 7, 30, 60 or 90-day personal-care challenge and record check-ins locally.', status: 'ready', group: 'Discover', kind: 'challenge', prompt: 'Name your personal challenge', accent: 'clay' },
]

export const getGroomlyApp = (id: string) => groomlyApps.find((app) => app.id === id)
