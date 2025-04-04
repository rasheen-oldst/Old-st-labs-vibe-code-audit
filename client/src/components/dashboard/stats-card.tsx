import { ArrowUpIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatsCardProps {
  title: string;
  value: number;
  icon: string;
  change?: { value: number; label: string };
  label?: string;
  color: "primary" | "yellow" | "red" | "blue";
}

export default function StatsCard({ title, value, icon, change, label, color }: StatsCardProps) {
  // Map icon string to component
  const getIcon = () => {
    switch (icon) {
      case "team":
        return (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        );
      case "time":
        return (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
        );
      case "file-warning":
        return (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
            <path d="M12 9v4" />
            <path d="M12 17h.01" />
          </svg>
        );
      case "file-list":
        return (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <path d="M14 2v6h6" />
            <path d="M16 13H8" />
            <path d="M16 17H8" />
            <path d="M10 9H8" />
          </svg>
        );
      default:
        return (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="16" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
          </svg>
        );
    }
  };

  // Map color to classes
  const getColorClasses = () => {
    switch (color) {
      case "primary":
        return {
          bg: "bg-primary-light bg-opacity-10",
          text: "text-primary",
          changeText: "text-green-500",
        };
      case "yellow":
        return {
          bg: "bg-yellow-500 bg-opacity-10",
          text: "text-yellow-500",
          changeText: "text-yellow-500",
        };
      case "red":
        return {
          bg: "bg-red-500 bg-opacity-10",
          text: "text-red-500",
          changeText: "text-red-500",
        };
      case "blue":
        return {
          bg: "bg-blue-500 bg-opacity-10",
          text: "text-blue-500",
          changeText: "text-green-500",
        };
      default:
        return {
          bg: "bg-primary-light bg-opacity-10",
          text: "text-primary",
          changeText: "text-green-500",
        };
    }
  };

  const colorClasses = getColorClasses();

  return (
    <div className="bg-white rounded-lg shadow-sm border border-neutral-200 p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-neutral-500 text-sm mb-1">{title}</p>
          <h3 className="text-2xl font-semibold text-neutral-800">{value}</h3>
        </div>
        <div className={cn("h-10 w-10 rounded-full flex items-center justify-center", colorClasses.bg)}>
          <div className={colorClasses.text}>{getIcon()}</div>
        </div>
      </div>
      
      <div className="mt-4 flex items-center text-sm">
        {change ? (
          <>
            <span className={colorClasses.changeText + " font-medium"}>
              <ArrowUpIcon className="inline h-4 w-4" /> {change.value}%
            </span>
            <span className="text-neutral-500 ml-2">{change.label}</span>
          </>
        ) : (
          <span className={colorClasses.changeText + " font-medium"}>{label}</span>
        )}
      </div>
    </div>
  );
}
