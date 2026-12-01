/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Racine explicite : un package-lock.json dans un dossier parent égarerait Next.js
  outputFileTracingRoot: __dirname,
  // Headers pour le service worker
  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=0, must-revalidate',
          },
          {
            key: 'Service-Worker-Allowed',
            value: '/',
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;