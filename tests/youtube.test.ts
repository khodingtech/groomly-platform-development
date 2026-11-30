import { describe, expect, it } from 'vitest'
import { getYouTubeVideoId } from '@/lib/groomly/youtube'

describe('YouTube video URL validation', () => {
  it('accepts supported YouTube watch, short and embed URLs', () => {
    expect(getYouTubeVideoId('https://www.youtube.com/watch?v=q0ztRzAfpgg&t=15')).toBe('q0ztRzAfpgg')
    expect(getYouTubeVideoId('https://youtu.be/q0ztRzAfpgg?si=share')).toBe('q0ztRzAfpgg')
    expect(getYouTubeVideoId('https://youtube.com/shorts/q0ztRzAfpgg')).toBe('q0ztRzAfpgg')
    expect(getYouTubeVideoId('https://www.youtube-nocookie.com/embed/q0ztRzAfpgg')).toBe('q0ztRzAfpgg')
  })

  it('rejects non-YouTube hosts, insecure schemes and malformed IDs', () => {
    expect(getYouTubeVideoId('https://youtube.com.evil.example/watch?v=q0ztRzAfpgg')).toBeNull()
    expect(getYouTubeVideoId('http://youtube.com/watch?v=q0ztRzAfpgg')).toBeNull()
    expect(getYouTubeVideoId('https://youtube.com/watch?v=short')).toBeNull()
    expect(getYouTubeVideoId('javascript://youtube.com/watch?v=q0ztRzAfpgg')).toBeNull()
    expect(getYouTubeVideoId('https://www.youtube.com/channel/q0ztRzAfpgg')).toBeNull()
  })
})
