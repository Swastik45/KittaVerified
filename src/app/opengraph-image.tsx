import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = 'KittaVerified — Verified Land Parcels, Nepal';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#08130e',
          color: '#f5f0e6',
          padding: '72px 80px',
          border: '12px solid #0d1d16',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 22,
            letterSpacing: '0.2em',
            textTransform: 'uppercase',
            color: '#e6b35a',
            fontWeight: 700,
          }}
        >
          <span>KittaVerified</span>
          <span style={{ color: '#b8b09f' }}>Nepal</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div
            style={{
              fontSize: 74,
              fontWeight: 800,
              lineHeight: 1.02,
              letterSpacing: '-0.03em',
              maxWidth: 960,
            }}
          >
            Papers checked before land goes live.
          </div>
          <div
            style={{
              fontSize: 28,
              color: '#d5cec0',
              lineHeight: 1.35,
              maxWidth: 880,
            }}
          >
            Lalpurja, Citizenship ID, Cadastral Naksha, and Tax Receipt verified by a named admin.
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '2px solid rgba(245, 240, 230, 0.2)',
            paddingTop: 28,
            fontSize: 20,
            color: '#b8b09f',
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
          }}
        >
          <span>kitta-verified.vercel.app</span>
          <span style={{ color: '#e6b35a' }}>Pre-Transfer Verification</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
