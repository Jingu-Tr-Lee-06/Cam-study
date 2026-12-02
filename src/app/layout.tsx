import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'CAM.STUDY | 임용 캠 스터디',
  description: '무료 P2P WebRTC 기반 임용고시 전용 캠 스터디 및 순공 트래커',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className="dark">
      <body className="h-dvh w-screen overflow-hidden bg-[#09090B] text-[#E4E4E7]">
        {children}
      </body>
    </html>
  );
}