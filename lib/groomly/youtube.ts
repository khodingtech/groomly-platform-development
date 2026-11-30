const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/
const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com'])

export type YouTubeMetadata = { videoId: string; videoUrl: string; title: string; channel: string }

export function getYouTubeVideoId(value: string): string | null {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password) return null
    const host = url.hostname.toLowerCase()
    const segments = url.pathname.split('/').filter(Boolean)
    let id: string | null = null

    if (host === 'youtu.be') id = segments[0] ?? null
    else if (YOUTUBE_HOSTS.has(host)) {
      if (url.pathname === '/watch') id = url.searchParams.get('v')
      else if (['shorts', 'embed', 'live'].includes(segments[0] ?? '')) id = segments[1] ?? null
    }

    return id && VIDEO_ID_PATTERN.test(id) ? id : null
  } catch {
    return null
  }
}

export async function fetchYouTubeMetadata(videoId: string): Promise<YouTubeMetadata> {
  if (!VIDEO_ID_PATTERN.test(videoId)) throw new Error('Enter a valid YouTube video URL.')
  const videoUrl = `https://www.youtube.com/watch?v=${videoId}`
  const endpoint = new URL('https://www.youtube.com/oembed')
  endpoint.searchParams.set('url', videoUrl)
  endpoint.searchParams.set('format', 'json')

  let response: Response
  try {
    response = await fetch(endpoint, { credentials: 'omit', signal: AbortSignal.timeout(8_000) })
  } catch {
    throw new Error('Could not reach YouTube. Check your connection and try again.')
  }
  if (response.status === 404) throw new Error('That video is unavailable or does not allow embedding.')
  if (!response.ok) throw new Error('YouTube could not verify this video right now.')

  const payload: unknown = await response.json()
  if (typeof payload !== 'object' || payload === null) throw new Error('YouTube returned incomplete video details.')
  const data = payload as Record<string, unknown>
  if (typeof data.title !== 'string' || typeof data.author_name !== 'string') throw new Error('YouTube returned incomplete video details.')
  return { videoId, videoUrl, title: data.title.slice(0, 200), channel: data.author_name.slice(0, 120) }
}
