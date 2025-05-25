import React from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { InfoIcon } from "lucide-react";

export default function CarbonEmissionsHelp() {
  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <InfoIcon className="h-5 w-5" />
          Carbon Emissions Tracker Information
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Accordion type="single" collapsible className="w-full">
          <AccordionItem value="item-1">
            <AccordionTrigger>How is CO2e calculated?</AccordionTrigger>
            <AccordionContent>
              <p className="mb-2">
                Carbon dioxide equivalent (CO2e) is calculated by multiplying activity data 
                (e.g., liters of fuel or kilowatt-hours of electricity) by standardized 
                emission factors from recognized sources:
              </p>
              <ul className="list-disc pl-6 space-y-1">
                <li>
                  <strong>Diesel fuel:</strong> 2.68 kg CO2e per liter (DEFRA 2023)
                </li>
                <li>
                  <strong>Petrol/gasoline:</strong> 2.31 kg CO2e per liter (DEFRA 2023)
                </li>
                <li>
                  <strong>Natural gas:</strong> 0.18 kg CO2e per kWh (DEFRA 2023)
                </li>
                <li>
                  <strong>LPG:</strong> 2.94 kg CO2e per kg (DEFRA 2023)
                </li>
                <li>
                  <strong>Refrigerants:</strong> GWP values from IPCC AR5 (e.g., R410A = 2088)
                </li>
                <li>
                  <strong>Electricity:</strong> 0.233 kg CO2e per kWh (UK grid average, DEFRA 2023)
                </li>
              </ul>
              <p className="mt-3">
                These values are then converted from kilograms to tonnes (1 tonne = 1000 kg) for 
                standard carbon reporting. Emission factors are updated annually by government 
                environmental agencies to reflect changes in the carbon intensity of fuels and 
                electricity grids.
              </p>
            </AccordionContent>
          </AccordionItem>
          
          <AccordionItem value="item-2">
            <AccordionTrigger>Data Entry Guidelines</AccordionTrigger>
            <AccordionContent>
              <Alert className="mb-4">
                <AlertTitle>Important</AlertTitle>
                <AlertDescription>
                  Only one entry per month is allowed. If you need to update data for a specific 
                  month, please edit the existing entry rather than creating a duplicate.
                </AlertDescription>
              </Alert>
              <p className="mb-2">To maintain accurate records:</p>
              <ul className="list-disc pl-6 space-y-1">
                <li>Enter data for each calendar month separately</li>
                <li>Use the edit button (pencil icon) to modify existing entries</li>
                <li>Use the delete button (trash icon) to completely remove an entry</li>
                <li>When you delete an entry, it is permanently removed from the database</li>
                <li>All values should be entered in their original units (liters, kWh, etc.)</li>
              </ul>
            </AccordionContent>
          </AccordionItem>
          
          <AccordionItem value="item-3">
            <AccordionTrigger>Environmental Impact of AI Usage</AccordionTrigger>
            <AccordionContent>
              <p className="mb-3">
                The environmental impact of AI systems is an important consideration in your 
                organization's carbon footprint. When you use AI features in Buybill:
              </p>
              <ul className="list-disc pl-6 space-y-1">
                <li>
                  <strong>Direct responsibility:</strong> Buybill is responsible for the carbon 
                  emissions from our servers and AI processing systems. We include this in our 
                  organizational carbon accounting.
                </li>
                <li>
                  <strong>Indirect impacts:</strong> Your organization doesn't need to directly 
                  account for AI usage in your carbon emissions, as this would result in 
                  double-counting (Buybill already accounts for it).
                </li>
                <li>
                  <strong>AI efficiency:</strong> Modern AI systems are becoming increasingly 
                  energy-efficient. The carbon impact per query is relatively small 
                  (approximately 0.0001 kg CO2e per query) and falls under Scope 3 emissions 
                  for Buybill.
                </li>
              </ul>
              <p className="mt-3">
                We continuously work to minimize the environmental impact of our AI systems 
                through optimization and the use of renewable energy for our cloud infrastructure.
              </p>
            </AccordionContent>
          </AccordionItem>
          
          <AccordionItem value="item-4">
            <AccordionTrigger>Understanding Scope 1, 2, and 3 Emissions</AccordionTrigger>
            <AccordionContent>
              <p className="mb-2">Carbon emissions are categorized into three scopes:</p>
              <ul className="list-disc pl-6 space-y-1">
                <li>
                  <strong>Scope 1 (Direct emissions):</strong> Emissions directly from sources 
                  owned or controlled by your organization, such as vehicle fuel, natural gas 
                  consumption, and refrigerant leakage.
                </li>
                <li>
                  <strong>Scope 2 (Indirect emissions):</strong> Emissions from purchased 
                  electricity, steam, heating, and cooling. These are generated at power plants 
                  but result from your organization's energy consumption.
                </li>
                <li>
                  <strong>Scope 3 (Value chain emissions):</strong> All other indirect emissions 
                  from your value chain, including purchased goods and services, business travel, 
                  employee commuting, waste disposal, and use of sold products. This tracker 
                  currently focuses on Scopes 1 and 2, with Scope 3 tracking planned for future 
                  updates.
                </li>
              </ul>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </CardContent>
    </Card>
  );
}