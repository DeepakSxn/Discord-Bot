/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Externalize pdf-parse and pdfjs-dist to avoid webpack bundling issues
  webpack: (config, { isServer }) => {
    if (isServer) {
      // Externalize pdf-parse and related packages for server-side
      config.externals = config.externals || []
      config.externals.push({
        'pdf-parse': 'commonjs pdf-parse',
        'pdfjs-dist': 'commonjs pdfjs-dist',
      })
    }
    return config
  },
}

module.exports = nextConfig
