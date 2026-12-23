import { Unbounded, Manrope } from 'next/font/google';
import './globals.css';
import IconStyle from '@/components/IconStyle';
import ErrorBoundary from '@/components/ErrorBoundary';

const display = Unbounded({ subsets: ['latin', 'cyrillic'], weight: ['600', '700'], variable: '--font-display' });
const body = Manrope({ subsets: ['latin', 'cyrillic'], weight: ['500', '600', '700', '800'], variable: '--font-body' });

export const metadata = {
  title: "Bandwise",
  description: 'A personalized IELTS prep space with a coach who knows the exam',
};

export const viewport = { themeColor: '#F7F6EE' };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body className="font-body min-h-screen">
        <ErrorBoundary><IconStyle>{children}</IconStyle></ErrorBoundary>
      </body>
    </html>
  );
}
