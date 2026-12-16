import "./globals.css";
import { Providers } from "@/components/providers/Providers";
import { AppShell } from "@/components/layout/AppShell";

export const metadata = {
  title: "BD Vocab Master — Bangladesh Govt & Bank English Vocabulary Platform",
  description:
    "100% complete interactive English Vocabulary Learning System for Bangladesh 9th/10th Grade Govt, BCS, Government Bank & Private Bank recruitment exams.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
