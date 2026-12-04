/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      {
        source: "/long",
        destination: "/category/auto-clipper",
        permanent: false,
      },
      {
        source: "/auto-clipper",
        destination: "/category/auto-clipper",
        permanent: false,
      },
      {
        source: "/sports",
        destination: "/category/sports",
        permanent: false,
      },
      {
        source: "/asmr",
        destination: "/category/asmr",
        permanent: false,
      },
      {
        source: "/magic",
        destination: "/category/magic",
        permanent: false,
      },
      {
        source: "/gif-studio",
        destination: "/category/gif-studio",
        permanent: false,
      },
      {
        source: "/community",
        destination: "/category/community",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
