/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      {
        source: "/long",
        destination: "/auto-clipper",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
