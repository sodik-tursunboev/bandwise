export default function manifest() {
  return {
    name: 'Bandwise',
    short_name: 'Bandwise',
    description: 'IELTS practice',
    start_url: '/',
    display: 'standalone',
    background_color: '#FF9AC5',
    theme_color: '#FF9AC5',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
