import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { HelpCircle } from "lucide-react";

interface FieldTooltipProps {
  content: string;
  side?: "top" | "right" | "bottom" | "left";
  width?: string;
}

export function FieldTooltip({ content, side = "top", width = "w-60" }: FieldTooltipProps) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <HelpCircle className="h-4 w-4 text-muted-foreground cursor-help ml-1.5" />
        </TooltipTrigger>
        <TooltipContent side={side} className={width}>
          <p className="text-sm">{content}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}