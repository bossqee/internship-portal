import './globals.css';
import Providers from '@/components/Providers';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';

export const metadata = {
  title: 'ระบบจัดหาสถานที่ฝึกงานและเอกสารออนไลน์ | วิทยาลัยเทคนิคชลบุรี',
  description: 'ระบบสารสนเทศเพื่อประชาสัมพันธ์ จัดหาสถานที่ฝึกงาน และออกเอกสารออนไลน์ วิทยาลัยเทคนิคชลบุรี',
  icons: {
    icon: '/ctc-logo.png',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600&family=Kanit:wght@400;500;600;700&family=Sarabun:wght@300;400;500;600;700&display=swap"
        />
      </head>
      <body className="flex min-h-screen flex-col bg-[#F4F8F7] font-body text-[#0F172A] antialiased">
        <Providers>
          <Navbar />
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
