/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_NODE_API_URL: process.env.NEXT_PUBLIC_NODE_API_URL || 'http://localhost:3001/api',
    NEXT_PUBLIC_PYTHON_API_URL: process.env.NEXT_PUBLIC_PYTHON_API_URL || 'http://localhost:5001/api',
    NEXT_PUBLIC_SOCKET_URL: process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:3001'
  },
  async rewrites() {
    return [
      {
        source: '/api/node/:path*',
        destination: 'http://localhost:3001/api/:path*'
      },
      {
        source: '/api/python/:path*',
        destination: 'http://localhost:5001/api/:path*'
      }
    ]
  }
}

module.exports = nextConfig
