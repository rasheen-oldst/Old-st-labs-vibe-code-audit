import React from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { HelpCircle } from "lucide-react";

interface HelpTipProps {
  content: React.ReactNode;
}

export function HelpTip({ content }: HelpTipProps) {
  return (
    <TooltipProvider>
      <Tooltip delayDuration={300}>
        <TooltipTrigger asChild>
          <span className="inline-flex items-center ml-1 cursor-help">
            <HelpCircle className="h-4 w-4 text-neutral-400" />
          </span>
        </TooltipTrigger>
        <TooltipContent className="max-w-sm p-3 text-sm">
          {content}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// Pre-defined help tips for sustainability concepts
export const helpTipContent = {
  organizationalContext: (
    <div>
      <p>
        <strong>Organizational Context</strong> defines the internal and external factors that might 
        affect your organization's ability to achieve its environmental objectives. It includes:
      </p>
      <ul className="list-disc pl-4 mt-1 space-y-1">
        <li>Your business activities, products, and services</li>
        <li>Legal requirements and regulations</li>
        <li>Environmental conditions that might affect or be affected by your organization</li>
        <li>Needs and expectations of interested parties</li>
      </ul>
    </div>
  ),

  environmentalAspectsAndImpacts: (
    <div>
      <p>
        <strong>Environmental Aspects</strong> are elements of your organization's activities, 
        products, or services that interact with the environment.
      </p>
      <p className="mt-1">
        <strong>Environmental Impacts</strong> are the changes to the environment, whether 
        adverse or beneficial, that result from these aspects.
      </p>
      <p className="mt-1">
        Examples:
      </p>
      <ul className="list-disc pl-4 mt-1 space-y-1">
        <li><strong>Aspect:</strong> Use of electricity | <strong>Impact:</strong> Resource depletion</li>
        <li><strong>Aspect:</strong> Waste generation | <strong>Impact:</strong> Land pollution</li>
        <li><strong>Aspect:</strong> Vehicle emissions | <strong>Impact:</strong> Air pollution</li>
      </ul>
    </div>
  ),

  environmentalPolicy: (
    <div>
      <p>
        <strong>Environmental Policy</strong> is a written statement that outlines your organization's:
      </p>
      <ul className="list-disc pl-4 mt-1 space-y-1">
        <li>Commitment to protecting the environment</li>
        <li>Specific environmental objectives</li>
        <li>Approach to legal compliance</li>
        <li>Framework for setting environmental goals</li>
      </ul>
      <p className="mt-1">
        This document is required by ISO 14001 and must be communicated to all employees 
        and made available to interested parties.
      </p>
    </div>
  ),

  sustainabilityAnalytics: (
    <div>
      <p>
        <strong>Sustainability Analytics</strong> help you measure and monitor your organization's 
        environmental performance over time, including:
      </p>
      <ul className="list-disc pl-4 mt-1 space-y-1">
        <li>Carbon emissions tracking</li>
        <li>Resource consumption metrics</li>
        <li>Waste reduction achievements</li>
        <li>Supplier sustainability data</li>
      </ul>
      <p className="mt-1">
        These metrics support continuous improvement and demonstrate your commitment to 
        environmental sustainability to stakeholders.
      </p>
    </div>
  ),

  carbonNeutral: (
    <div>
      <p>
        <strong>Carbon Neutral</strong> means that an organization balances its carbon emissions by:
      </p>
      <ul className="list-disc pl-4 mt-1 space-y-1">
        <li>Measuring its carbon footprint</li>
        <li>Reducing emissions where possible</li>
        <li>Offsetting remaining emissions through carbon credits or projects</li>
      </ul>
      <p className="mt-1">
        Achieving carbon neutrality is a key step toward environmental sustainability and 
        climate change mitigation.
      </p>
    </div>
  ),

  environmentalRisks: (
    <div>
      <p>
        <strong>Environmental Risks</strong> are potential negative events that could:
      </p>
      <ul className="list-disc pl-4 mt-1 space-y-1">
        <li>Harm the environment</li>
        <li>Lead to legal non-compliance</li>
        <li>Damage your organization's reputation</li>
        <li>Result in financial penalties</li>
      </ul>
      <p className="mt-1">
        ISO 14001 requires organizations to identify, assess, and mitigate environmental risks 
        through a systematic risk management process.
      </p>
    </div>
  )
};