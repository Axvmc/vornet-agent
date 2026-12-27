/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  // Tambahkan baris ini bre:
  allowedDevOrigins: ['127.0.0.1', 'localhost'], 
  
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
  typescript: { ignoreBuildErrors: true }, // sementara untuk cek runtime
  eslint: { ignoreDuringBuilds: true },
  // ... config lainnya
};


export default nextConfig;