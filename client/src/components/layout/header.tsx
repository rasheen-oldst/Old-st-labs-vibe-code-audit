import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Bell, Search, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";

// Map paths to titles
const pageTitles: Record<string, string> = {
  "/": "Dashboard",
  "/company": "Organisation Profile",
  "/documents": "Documents",
  "/vendors": "Vendors",
  "/supply-chain": "Supply Chain",
  "/reports": "Reports",
};

export default function Header({ onMenuToggle }: { onMenuToggle: () => void }) {
  const [location] = useLocation();
  const [pageTitle, setPageTitle] = useState("Dashboard");

  // Update page title based on current location
  useEffect(() => {
    setPageTitle(pageTitles[location] || "Dashboard");
  }, [location]);

  return (
    <header className="bg-white border-b border-neutral-200 px-4 py-3 flex items-center justify-between">
      <div className="flex items-center">
        <button
          className="mr-4 text-neutral-500 md:hidden"
          onClick={onMenuToggle}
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
              d="M4 6h16M4 12h16M4 18h16"
            />
          </svg>
        </button>
        <h1 className="text-lg font-semibold text-neutral-800">{pageTitle}</h1>
      </div>

      <div className="flex items-center space-x-4">
        {/* Notifications */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative">
              <Bell className="h-5 w-5 text-neutral-500" />
              <Badge className="absolute -top-1 -right-1 h-4 w-4 bg-red-500 p-0 flex items-center justify-center">
                <span className="text-[10px]">2</span>
              </Badge>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <DropdownMenuLabel>Notifications</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="py-3 px-4 cursor-pointer">
              <div>
                <p className="font-medium text-sm">Insurance certificate expiring</p>
                <p className="text-xs text-neutral-500 mt-1">Worker's Compensation - Expires in 7 days</p>
              </div>
            </DropdownMenuItem>
            <DropdownMenuItem className="py-3 px-4 cursor-pointer">
              <div>
                <p className="font-medium text-sm">Vendor approval request</p>
                <p className="text-xs text-neutral-500 mt-1">Acme Supplies Inc. requested approval</p>
              </div>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="py-2 text-center text-primary font-medium">
              View all notifications
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Search */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon">
              <Search className="h-5 w-5 text-neutral-500" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80 p-3">
            <input
              type="text"
              placeholder="Search..."
              className="w-full p-2 border border-neutral-200 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
            />
            <DropdownMenuSeparator className="my-2" />
            <p className="text-xs text-neutral-500 px-2">Recent searches</p>
            <DropdownMenuItem className="py-2">Insurance documents</DropdownMenuItem>
            <DropdownMenuItem className="py-2">Vendor approval</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Settings */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon">
              <Settings className="h-5 w-5 text-neutral-500" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem>Profile Settings</DropdownMenuItem>
            <DropdownMenuItem>Company Settings</DropdownMenuItem>
            <DropdownMenuItem>Notification Preferences</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem>Help & Support</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
