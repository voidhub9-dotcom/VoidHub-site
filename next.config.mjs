/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingIncludes: { '/art/*': ['./public/logo.png', './public/voidhub-tilt.jpg', './public/game-wall.webp'] },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
