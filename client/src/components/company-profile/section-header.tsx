import { HelpCircle, Save } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";

interface SectionHeaderProps {
  title: string;
  tooltipText?: string;
  className?: string;
  onSave?: () => void;
  canSave?: boolean;
  showSaveButton?: boolean;
  isSaving?: boolean;
}

export function SectionHeader({ 
  title, 
  tooltipText, 
  className = "", 
  onSave, 
  canSave = true, 
  showSaveButton = true, 
  isSaving = false 
}: SectionHeaderProps) {
  return (
    <div className={`flex items-center justify-between w-full ${className}`}>
      <div className="inline-flex items-center">
        <span className="text-lg font-semibold">{title}</span>
        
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
      
      {showSaveButton && onSave && (
        <Button
          type="button"
          size="sm"
          onClick={onSave}
          disabled={!canSave || isSaving}
          className="ml-auto"
        >
          {isSaving ? (
            <>
              <span className="animate-spin mr-2">⟳</span> Saving...
            </>
          ) : (
            <>
              <Save className="h-4 w-4 mr-2" /> Save
            </>
          )}
        </Button>
      )}
    </div>
  );
}