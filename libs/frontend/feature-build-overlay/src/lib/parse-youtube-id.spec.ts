import { parseYouTubeId } from './parse-youtube-id'

describe('parseYouTubeId', () => {
  const id = 'aB0_12-xYZ9'

  it.each([
    `https://www.youtube.com/watch?list=123&v=${id}&t=5`,
    `http://m.youtube.com/watch?v=${id}`,
    ` https://youtu.be/${id}?si=abc `,
    `https://youtube.com/shorts/${id}/#fragment`,
    `https://www.youtube.com/embed/${id}?autoplay=1`,
    `https://www.youtube-nocookie.com/embed/${id}`,
  ])('extracts only the ID from %s', (url) => {
    expect(parseYouTubeId(url)).toBe(id)
  })

  it.each([
    undefined,
    id,
    'https://',
    'https://youtube.com/watch',
    `https://youtube.com.evil.example/watch?v=${id}`,
    `https://notyoutube.com/watch?v=${id}`,
    `https://youtube.com@evil.example/watch?v=${id}`,
    `https://user@youtu.be/${id}`,
    `https://youtu.be:1234/${id}`,
    `https:///youtu.be/${id}`,
    `https://youtube.com/foo/../embed/${id}`,
    `ftp://youtu.be/${id}`,
    `https://youtube.com/watch?v=${id}&v=second`,
    `https://youtube.com/unknown?v=${id}`,
    `https://youtube.com/embed/${id}/extra`,
    `https://youtu.be/${id}x`,
    'https://youtube.com/shorts/1234567890',
    'https://youtu.be/1234567890!',
    'https://youtube.com/watch?v=1234567890%2F',
  ])('rejects %s', (url) => {
    expect(parseYouTubeId(url)).toBeUndefined()
  })
})
