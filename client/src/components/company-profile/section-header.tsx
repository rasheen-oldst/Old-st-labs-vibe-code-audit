import { HelpCircle } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface SectionHeaderProps {
  title: string;
  tooltipText?: string;
  className?: string;
}

export function SectionHeader({ title, tooltipText, className = "" }: SectionHeaderProps) {
  return (
    <div className={`flex items-center mb-4 ${className}`}>
      <h3 className="text-lg font-semibold">{title}</h3>
      
      {tooltipText && (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger>
              <HelpCircle className="h-4 w-4 text-muted-foreground cursor-help ml-2" />
            </TooltipTrigger>
            <TooltipContent side="right" className="w-80">
              <p className="text-sm">{tooltipText}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
    </div>
  );
}