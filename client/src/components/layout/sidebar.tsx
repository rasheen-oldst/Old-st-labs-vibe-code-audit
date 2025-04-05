import { useAuth } from "@/hooks/use-auth";
import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { useState, useEffect } from "react";
import { useMediaQuery } from "@/hooks/use-mobile";
import {
  Building,
  FileText,
  LayoutDashboard,
  LogOut,
  Route,
  Users,
  ChartBarBig,
  Settings,
  Shield,
} from "lucide-react";

type NavItem = {
  path: string;
  label: string;
  icon: React.ReactNode;
};

export default function Sidebar({ isMobileOpen, onMobileClose }: { isMobileOpen: boolean; onMobileClose: () => void }) {
  const { user, logoutMutation } = useAuth();
  const [location] = useLocation();
  const isMobile = useMediaQuery("(max-width: 768px)");

  // Close sidebar on navigation in mobile view
  const handleNavigation = () => {
    if (isMobile) {
      onMobileClose();
    }
  };

  // Effect to handle body scroll lock when mobile sidebar is open
  useEffect(() => {
    if (isMobile && isMobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }

    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isMobile, isMobileOpen]);

  // Base navigation items that all users can see
  const baseNavItems: NavItem[] = [
    {
      path: "/",
      label: "Dashboard",
      icon: <LayoutDashboard className="h-5 w-5" />,
    },
    {
      path: "/company",
      label: "Company Profile",
      icon: <Building className="h-5 w-5" />,
    },
    {
      path: "/insurance",
      label: "Insurance",
      icon: <Shield className="h-5 w-5" />,
    },
    {
      path: "/documents",
      label: "Documents",
      icon: <FileText className="h-5 w-5" />,
    },
    {
      path: "/vendors",
      label: "Vendors",
      icon: <Users className="h-5 w-5" />,
    },
    {
      path: "/supply-chain",
      label: "Supply Chain",
      icon: <Route className="h-5 w-5" />,
    },
    {
      path: "/reports",
      label: "Reports",
      icon: <ChartBarBig className="h-5 w-5" />,
    },
  ];
  
  // Add Settings link only for administrators
  const navItems = [...baseNavItems];
  if (user?.role === "administrator") {
    navItems.push({
      path: "/settings",
      label: "Settings",
      icon: <Settings className="h-5 w-5" />,
    });
  }

  const handleLogout = () => {
    logoutMutation.mutate();
  };

  // Calculate initials for user avatar
  const getInitials = () => {
    if (!user) return "";
    return `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`;
  };

  return (
    <>
      {/* Mobile overlay */}
      <div
        className={cn(
          "fixed inset-0 bg-neutral-900 bg-opacity-50 z-40 md:hidden",
          isMobileOpen ? "block" : "hidden"
        )}
        onClick={onMobileClose}
      />

      {/* Sidebar */}
      <aside
        className={cn(
          "w-64 bg-white border-r border-neutral-200 h-full flex flex-col fixed md:relative z-50 transform transition-transform duration-300 ease-in-out",
          isMobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0",
          "shadow-lg md:shadow-none"
        )}
      >
        {/* Logo */}
        <div className="flex items-center justify-between p-4 border-b border-neutral-200">
          <Link href="/" className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-primary rounded-md flex items-center justify-center">
              <span className="text-white font-bold text-lg">B</span>
            </div>
            <span className="text-lg font-semibold text-neutral-800">Buybill</span>
          </Link>
          <button
            className="text-neutral-500 hover:text-neutral-700 md:hidden"
            onClick={onMobileClose}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Navigation */}
        <div className="flex-1 overflow-y-auto py-4">
          <nav className="px-2 space-y-1">
            {navItems.map((item) => (
              <Link
                key={item.path}
                href={item.path}
                onClick={handleNavigation}
                className={cn(
                  "flex items-center px-3 py-2.5 text-sm font-medium rounded-md group",
                  location === item.path
                    ? "bg-primary text-white"
                    : "text-neutral-700 hover:bg-neutral-100 hover:text-primary"
                )}
              >
                <span className="mr-3 text-lg">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>
        </div>

        {/* User profile */}
        <div className="border-t border-neutral-200 p-4">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center text-white font-medium">
                {getInitials()}
              </div>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-neutral-700">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="text-xs text-neutral-500 capitalize">{user?.role}</p>
            </div>
            <div className="ml-auto">
              <button
                className="text-neutral-500 hover:text-neutral-700"
                onClick={handleLogout}
                disabled={logoutMutation.isPending}
              >
                <LogOut className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
