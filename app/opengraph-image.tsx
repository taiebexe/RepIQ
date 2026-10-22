import { ImageResponse } from 'next/og'

export const runtime = 'edge'
export const alt = 'RepIQ — Training analytics for Hevy'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

const ACCENT = '#e8642c'
const BARS = [38, 44, 41, 52, 49, 58, 55, 63, 61, 70, 68, 78]

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          background: '#0c0c0b',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px 80px',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '6px', height: '40px' }}>
            <div style={{ width: '11px', height: '18px', background: ACCENT, opacity: 0.45, borderRadius: '2px' }} />
            <div style={{ width: '11px', height: '29px', background: ACCENT, opacity: 0.7, borderRadius: '2px' }} />
            <div style={{ width: '11px', height: '40px', background: ACCENT, borderRadius: '2px' }} />
          </div>
          <span style={{ fontSize: '36px', fontWeight: 600, color: '#f0efec', letterSpacing: '-0.02em' }}>
            RepIQ
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexDirection: 'column', maxWidth: '620px' }}>
            <span
              style={{
                fontSize: '64px',
                fontWeight: 600,
                color: '#f0efec',
                lineHeight: 1.08,
                letterSpacing: '-0.03em',
              }}
            >
              Training analytics for Hevy
            </span>
            <span style={{ fontSize: '26px', color: '#8a8983', marginTop: '24px', lineHeight: 1.4 }}>
              Volume, frequency, strength trends and personal records across your entire workout history.
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '8px', height: '240px' }}>
            {BARS.map((h, i) => (
              <div
                key={i}
                style={{
                  width: '20px',
                  height: `${h * 3}px`,
                  background: ACCENT,
                  opacity: 0.35 + (i / BARS.length) * 0.65,
                  borderRadius: '3px 3px 0 0',
                }}
              />
            ))}
          </div>
        </div>
      </div>
    ),
    { ...size }
  )
}
