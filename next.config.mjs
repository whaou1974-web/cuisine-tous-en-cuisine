/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "actu.m6.fr" },
      { protocol: "https", hostname: "images.m6.fr" },
      { protocol: "https", hostname: "static.m6.fr" },
      { protocol: "https", hostname: "img.cuisineaz.com" },
    ],
  },
};

export default nextConfig;
