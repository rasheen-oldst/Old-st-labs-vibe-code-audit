import { useState } from "react";
import NewSidebar from "./new-sidebar";
import Header from "./header";
import { useMediaQuery } from "@/hooks/use-mobile";

export default function Layout({ children }: { children: React.ReactNode }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const isMobile = useMediaQuery("(max-width: 768px)");

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };

  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false);
  };

  return (
    <div className="flex h-screen overflow-hidden">
      {/* The z-index is important to make sure the sidebar is in front of any other elements */}
      <div className="relative z-20">
        {/* Sidebar - fixed for desktop, hidden for mobile unless toggled */}
        <NewSidebar isMobileOpen={isMobileMenuOpen} onMobileClose={closeMobileMenu} />
      </div>

      {/* Main Content - with left margin to make room for the fixed sidebar on desktop */}
      <div 
        className={`flex-1 flex flex-col h-screen overflow-hidden transition-all duration-300 ${!isMobile ? "ml-64" : "ml-0"}`}
      >
        {/* Header */}
        <Header onMenuToggle={toggleMobileMenu} />

        {/* Main content area - adjusted to account for fixed header */}
        <main className="flex-1 overflow-auto p-4 md:p-6 bg-neutral-50 w-full mt-16">
          {children}
        </main>
      </div>
    </div>
  );
}
