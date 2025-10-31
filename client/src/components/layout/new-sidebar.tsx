import { useAuth } from "@/hooks/use-auth";
import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { useState, useEffect } from "react";
import { useMediaQuery } from "@/hooks/use-mobile";
import { useAlerts } from "@/hooks/use-alerts";
import { useQuery } from "@tanstack/react-query";
import { Insurance, Certification, Contract } from "@shared/schema";
import {
  Building,
  FileText,
  FileCheck,
  LayoutDashboard,
  LogOut,
  Route,
  Users,
  ChartBarBig,
  Settings,
  Shield,
  AlertTriangle,
  ScrollText,
  MessageSquareText,
  Gauge,
  Leaf,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

type NavItem = {
  path: string;
  label: string;
  icon: React.ReactNode;
  badge?: React.ReactNode;
};

export default function NewSidebar({ isMobileOpen, onMobileClose }: { isMobileOpen: boolean; onMobileClose: () => void }) {
  const { user, logoutMutation } = useAuth();
  const [location] = useLocation();
  const isMobile = useMediaQuery("(max-width: 768px)");
  
  // Use shared alerts hook instead of fetching directly
  const { alertInsurances, alertCertifications, alertContracts } = useAlerts();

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
      label: "Control Centre",
      icon: <LayoutDashboard className="h-5 w-5" />,
    },
    {
      path: "/company",
      label: "Organisation Profile",
      icon: <Building className="h-5 w-5" />,
    },
    {
      path: "/insurance",
      label: "Insurance",
      icon: <Shield className="h-5 w-5" />,
      badge: alertInsurances.length > 0 ? (
        <Badge variant="destructive" className="flex items-center h-5 ml-2 px-1.5 py-0">
          <AlertTriangle className="h-3 w-3 mr-1" />
          {alertInsurances.length}
        </Badge>
      ) : undefined,
    },
    {
      path: "/certifications",
      label: "Certifications",
      icon: <FileCheck className="h-5 w-5" />,
      badge: alertCertifications.length > 0 ? (
        <Badge variant="destructive" className="flex items-center h-5 ml-2 px-1.5 py-0">
          <AlertTriangle className="h-3 w-3 mr-1" />
          {alertCertifications.length}
        </Badge>
      ) : undefined,
    },
    {
      path: "/contracts",
      label: "Contracts",
      icon: <ScrollText className="h-5 w-5" />,
      badge: alertContracts.length > 0 ? (
        <Badge variant="destructive" className="flex items-center h-5 ml-2 px-1.5 py-0">
          <AlertTriangle className="h-3 w-3 mr-1" />
          {alertContracts.length}
        </Badge>
      ) : undefined,
    },
    {
      path: "/documents",
      label: "Compliance Documents",
      icon: <FileText className="h-5 w-5" />,
    },
    {
      path: "/risk-register",
      label: "Risk Register",
      icon: <Gauge className="h-5 w-5" />,
    },

    {
      path: "/vendors",
      label: "Supply Chain",
      icon: <Route className="h-5 w-5" />,
    },
    {
      path: "/customers",
      label: "Customers",
      icon: <Users className="h-5 w-5" />,
    },
    {
      path: "/ask-susan",
      label: "Ask Susan",
      icon: <MessageSquareText className="h-5 w-5" />,
    },
  ];

  // Check if user should see Central Plexus
  const isBuybillAdmin = user?.role === "administrator" && user?.username === "admin" && user?.companyId === 1;
  
  // Use only base nav items (Central Plexus moved to bottom)
  let navItems = [...baseNavItems];

  // Force the exact text color we want
  const navLinkStyle = {
    color: "#4b5563", // This is a medium gray that should match standard text
    fontWeight: "normal",
  };
  
  const iconStyle = {
    color: "#4b5563" // Same medium gray for icons
  };

  return (
    <>
      {/* Mobile overlay */}
      {isMobile && isMobileOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40"
          onClick={onMobileClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar container */}
      <div
        className={cn(
          "fixed top-16 bottom-0 left-0 z-40 w-64 bg-white border-r border-neutral-200 flex flex-col transition-transform duration-300 ease-in-out transform",
          isMobile ? (isMobileOpen ? "translate-x-0" : "-translate-x-full") : "translate-x-0"
        )}
      >

        <nav className="flex-1 overflow-y-auto pt-2 px-4">
          <ul className="space-y-1">
            {navItems.map((item) => (
              <li key={item.path}>
                <Link 
                  href={item.path}
                  className={cn(
                    "flex items-center px-3 py-2 rounded-md hover:bg-neutral-100 transition-colors duration-150",
                    location === item.path && "bg-[#A0F9BE]"
                  )}
                  onClick={handleNavigation}
                >
                  <span className="mr-3" style={iconStyle}>{item.icon}</span>
                  <span className="flex-1" style={navLinkStyle}>{item.label}</span>
                  {item.badge && item.badge}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="p-4 border-t border-neutral-200">
          <div className="flex items-center mb-4">
            <div className="w-8 h-8 bg-neutral-200 rounded-full flex items-center justify-center mr-3">
              <span className="text-[#4b5563] font-semibold">{user?.firstName?.charAt(0)}{user?.lastName?.charAt(0)}</span>
            </div>
            <div className="flex-1">
              <div className="font-medium text-[#4b5563]">{user?.firstName} {user?.lastName}</div>
              <div className="text-xs text-[#4b5563]/70 capitalize">{user?.role}</div>
            </div>
          </div>
          
          {/* Central Plexus link - only for Buybill admin */}
          {isBuybillAdmin && (
            <Link 
              href="/admin-portal"
              className={cn(
                "w-full flex items-center px-3 py-2 rounded-md hover:bg-neutral-100 transition-colors duration-150 mb-2",
                location === "/admin-portal" && "bg-[#A0F9BE]"
              )}
              onClick={handleNavigation}
            >
              <ChartBarBig className="h-5 w-5 mr-3" style={iconStyle} />
              <span style={navLinkStyle}>Central Plexus</span>
            </Link>
          )}

          {/* Settings link */}
          <Link 
            href="/settings"
            className={cn(
              "w-full flex items-center px-3 py-2 rounded-md hover:bg-neutral-100 transition-colors duration-150 mb-2",
              location === "/settings" && "bg-[#A0F9BE]"
            )}
            onClick={handleNavigation}
          >
            <Settings className="h-5 w-5 mr-3" style={iconStyle} />
            <span style={navLinkStyle}>Settings & Account</span>
          </Link>

          {/* Logout button */}
          <button
            className="w-full flex items-center px-3 py-2 rounded-md hover:bg-neutral-100 transition-colors duration-150"
            onClick={async () => {
              await logoutMutation.mutateAsync();
              if (isMobile) onMobileClose();
            }}
          >
            <LogOut className="h-5 w-5 mr-3" style={iconStyle} />
            <span style={navLinkStyle}>Logout</span>
          </button>
        </div>
      </div>
    </>
  );
}