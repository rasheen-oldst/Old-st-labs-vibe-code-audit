import { useState, useEffect, useMemo, useRef } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { 
  Loader2, Plus, FileText, AlertTriangle, Download, Archive, 
  Pencil, Trash2, Eye, FileCheck, FileWarning, FileScan, 
  FileSearch, Lightbulb, RotateCcw, ChevronDown
} from "lucide-react";
import { Contract, insertContractSchema, PaymentMilestone, ContractAnalysis } from "@shared/schema";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, Controller, useFieldArray } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from "@/components/ui/sheet";
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

// Enhanced Analysis Display Component
interface ParsedAnalysis {
  executiveSummary?: string;
  disclaimer?: string;
  riskAssessment?: string;
  clauseIssues?: string[][];
  omissions?: string[][];
  recommendations?: string[];
  keyTakeaways?: string[];
}

interface AmendmentSelection {
  clauseNumber: string;
  issueDescription: string;
  proposedAmendment: string;
  selected: boolean;
}

interface OmissionSelection {
  missingElement: string;
  proposedSolution: string;
  selected: boolean;
}

interface EnhancedAnalysisDisplayProps {
  analysis: string;
  onSelectionsChange?: (amendments: AmendmentSelection[], omissions: OmissionSelection[]) => void;
  allowSelection?: boolean;
}

const EnhancedAnalysisDisplay = ({ 
  analysis, 
  onSelectionsChange, 
  allowSelection = false 
}: EnhancedAnalysisDisplayProps) => {
  const [selectedAmendments, setSelectedAmendments] = useState<AmendmentSelection[]>([]);
  const [selectedOmissions, setSelectedOmissions] = useState<OmissionSelection[]>([]);

  const parseStructuredAnalysis = (text: string): ParsedAnalysis => {
    const sections: ParsedAnalysis = {};
    
    // Extract Executive Summary
    const summaryMatch = text.match(/\*\*EXECUTIVE SUMMARY\*\*([\s\S]*?)(?=\*\*|$)/i);
    if (summaryMatch) {
      sections.executiveSummary = summaryMatch[1].trim();
    }
    
    // Extract Disclaimer
    const disclaimerMatch = text.match(/\*\*DISCLAIMER\*\*([\s\S]*?)(?=\*\*|$)/i);
    if (disclaimerMatch) {
      sections.disclaimer = disclaimerMatch[1].trim();
    }
    
    // Extract Risk Assessment
    const riskMatch = text.match(/\*\*RISK ASSESSMENT\*\*([\s\S]*?)(?=\*\*|$)/i);
    if (riskMatch) {
      sections.riskAssessment = riskMatch[1].trim();
    }
    
    // Parse table data with better logic for text-based tables
    const parseTableFromText = (tableText: string) => {
      const lines = tableText.split('\n').filter(line => line.trim());
      const tableData = [];
      
      // Look for lines that contain pipe characters for table structure
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        
        // Skip header separators and empty lines
        if (line.includes('---') || line.includes('===') || !line.includes('|')) {
          continue;
        }
        
        // Parse table row
        const cells = line.split('|').map(cell => cell.trim()).filter(cell => cell.length > 0);
        
        // Only include rows with meaningful content (not just headers)
        if (cells.length >= 2 && !cells.every(cell => /^[A-Z\s]+$/.test(cell))) {
          tableData.push(cells);
        }
      }
      
      return tableData;
    };
    
    // Parse clause issues from the existing raw text format
    const parseClauseIssuesFromRawText = (text: string) => {
      const issues = [];
      const lines = text.split('\n');
      
      // Look for patterns like "| Delivery | "The Supplier shall..." | Issue... | Amendment... |"
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        
        if (line.startsWith('|') && line.endsWith('|') && line.split('|').length >= 4) {
          const parts = line.split('|').map(p => p.trim()).filter(p => p.length > 0);
          
          // Skip header rows and separator rows
          if (parts.length >= 3 && 
              !parts.every(p => /^[A-Z\s]+$/.test(p)) && 
              !parts.every(p => p.includes('-'))) {
            issues.push(parts);
          }
        }
      }
      
      return issues;
    };
    
    // Extract Clause Issues Table
    const clauseTableMatch = text.match(/\*\*CLAUSE-SPECIFIC ISSUES\*\*([\s\S]*?)(?=\*\*|$)/i);
    if (clauseTableMatch) {
      const tableData = parseTableFromText(clauseTableMatch[1]);
      if (tableData.length === 0) {
        // Try parsing from raw text format
        sections.clauseIssues = parseClauseIssuesFromRawText(clauseTableMatch[1]);
      } else {
        sections.clauseIssues = tableData;
      }
    }
    
    // Extract Omissions Table
    const omissionsTableMatch = text.match(/\*\*CONTRACT OMISSIONS\*\*([\s\S]*?)(?=\*\*|$)/i);
    if (omissionsTableMatch) {
      sections.omissions = parseTableFromText(omissionsTableMatch[1]);
    }
    
    // Extract Recommendations
    const recMatch = text.match(/\*\*GENERAL RECOMMENDATIONS\*\*([\s\S]*?)(?=\*\*|$)/i);
    if (recMatch) {
      sections.recommendations = recMatch[1].split('•').map(item => item.trim()).filter(item => item.length > 0);
    }
    
    // Extract Key Takeaways
    const takeawaysMatch = text.match(/\*\*KEY TAKEAWAYS\*\*([\s\S]*?)(?=\*\*|$)/i);
    if (takeawaysMatch) {
      sections.keyTakeaways = takeawaysMatch[1].split('•').map(item => item.trim()).filter(item => item.length > 0);
    }
    
    return sections;
  };

  const parsed = useMemo(() => parseStructuredAnalysis(analysis), [analysis]);

  // Initialize selections when analysis changes
  useEffect(() => {
    if (allowSelection) {
      // Initialize amendments
      const amendments: AmendmentSelection[] = (parsed.clauseIssues || []).map((row) => ({
        clauseNumber: row[0] || 'N/A',
        issueDescription: row[row.length === 4 ? 2 : 1] || 'N/A',
        proposedAmendment: row[row.length === 4 ? 3 : 2] || 'N/A',
        selected: false
      }));
      setSelectedAmendments(amendments);

      // Initialize omissions
      const omissions: OmissionSelection[] = (parsed.omissions || []).map((row) => ({
        missingElement: row[0] || 'N/A',
        proposedSolution: row[1] || 'N/A',
        selected: false
      }));
      setSelectedOmissions(omissions);
    }
  }, [analysis, allowSelection]);

  // Notify parent of selection changes
  useEffect(() => {
    if (onSelectionsChange) {
      onSelectionsChange(selectedAmendments, selectedOmissions);
    }
  }, [selectedAmendments, selectedOmissions, onSelectionsChange]);

  // Handle amendment selection change
  const handleAmendmentSelectionChange = (index: number, checked: boolean) => {
    setSelectedAmendments(prev => 
      prev.map((item, i) => i === index ? { ...item, selected: checked } : item)
    );
  };

  // Handle omission selection change
  const handleOmissionSelectionChange = (index: number, checked: boolean) => {
    setSelectedOmissions(prev => 
      prev.map((item, i) => i === index ? { ...item, selected: checked } : item)
    );
  };
  


  return (
    <div className="space-y-6">
      {/* Executive Summary */}
      {parsed.executiveSummary && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center text-slate-900">
              <FileText className="h-5 w-5 mr-2" />
              Executive Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-slate-700 leading-relaxed">{parsed.executiveSummary}</p>
          </CardContent>
        </Card>
      )}

      {/* Important Disclaimer */}
      {parsed.disclaimer && (
        <Alert className="border-red-200 bg-red-50">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle className="text-red-700">Important Disclaimer</AlertTitle>
          <AlertDescription className="text-red-700">
            {parsed.disclaimer}
          </AlertDescription>
        </Alert>
      )}

      {/* Risk Assessment */}
      {parsed.riskAssessment && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center text-slate-900">
              <AlertTriangle className="h-5 w-5 mr-2" />
              Risk Assessment
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-slate-700 font-medium">{parsed.riskAssessment}</p>
          </CardContent>
        </Card>
      )}

      {/* Clause-Specific Issues Table */}
      {parsed.clauseIssues && parsed.clauseIssues.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center text-amber-600">
              <FileWarning className="h-5 w-5 mr-2" />
              Clause-Specific Issues
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table className="border-collapse">
                <TableHeader>
                  <TableRow className="bg-amber-50 border-b-2 border-amber-200">
                    {allowSelection && (
                      <TableHead className="font-semibold text-amber-900 border-r border-amber-200 px-4 py-3 w-12">Select</TableHead>
                    )}
                    <TableHead className="font-semibold text-amber-900 border-r border-amber-200 px-4 py-3">Clause Number</TableHead>
                    <TableHead className="font-semibold text-amber-900 border-r border-amber-200 px-4 py-3">Issue Description</TableHead>
                    <TableHead className="font-semibold text-amber-900 px-4 py-3">Proposed Amendment</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parsed.clauseIssues.map((row, index) => (
                    <TableRow key={index} className={index % 2 === 0 ? "bg-white hover:bg-amber-25" : "bg-amber-25 hover:bg-amber-50"}>
                      {allowSelection && (
                        <TableCell className="align-top border-r border-amber-200 px-4 py-4 text-center">
                          <Checkbox
                            checked={selectedAmendments[index]?.selected || false}
                            onCheckedChange={(checked) => handleAmendmentSelectionChange(index, checked as boolean)}
                            data-testid={`checkbox-amendment-${index}`}
                          />
                        </TableCell>
                      )}
                      <TableCell className="font-semibold text-amber-800 align-top border-r border-amber-200 bg-amber-50 px-4 py-4 min-w-32">
                        <Badge variant="outline" className="text-amber-800 border-amber-300">
                          {row[0] || 'N/A'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm align-top border-r border-amber-200 px-4 py-4 max-w-md">
                        <div className="leading-relaxed text-slate-700">{row[row.length === 4 ? 2 : 1] || 'N/A'}</div>
                      </TableCell>
                      <TableCell className="text-sm align-top px-4 py-4 max-w-md">
                        <div className="leading-relaxed text-slate-600 italic">{row[row.length === 4 ? 3 : 2] || 'N/A'}</div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Contract Omissions Table */}
      {parsed.omissions && parsed.omissions.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center text-orange-600">
              <AlertTriangle className="h-5 w-5 mr-2" />
              Contract Omissions
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table className="border-collapse">
                <TableHeader>
                  <TableRow className="bg-orange-50 border-b-2 border-orange-200">
                    {allowSelection && (
                      <TableHead className="font-semibold text-orange-900 border-r border-orange-200 px-4 py-3 w-12">Select</TableHead>
                    )}
                    <TableHead className="font-semibold text-orange-900 border-r border-orange-200 px-4 py-3">Missing Element</TableHead>
                    <TableHead className="font-semibold text-orange-900 px-4 py-3">Proposed Solution</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parsed.omissions.map((row, index) => (
                    <TableRow key={index} className={index % 2 === 0 ? "bg-white hover:bg-orange-25" : "bg-orange-25 hover:bg-orange-50"}>
                      {allowSelection && (
                        <TableCell className="align-top border-r border-orange-200 px-4 py-4 text-center">
                          <Checkbox
                            checked={selectedOmissions[index]?.selected || false}
                            onCheckedChange={(checked) => handleOmissionSelectionChange(index, checked as boolean)}
                            data-testid={`checkbox-omission-${index}`}
                          />
                        </TableCell>
                      )}
                      <TableCell className="font-medium text-orange-800 align-top border-r border-orange-200 px-4 py-4 max-w-md">
                        <div className="leading-relaxed">{row[0]}</div>
                      </TableCell>
                      <TableCell className="text-sm align-top px-4 py-4 max-w-md">
                        <div className="leading-relaxed text-slate-600 italic">{row[1]}</div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* General Recommendations */}
      {parsed.recommendations && parsed.recommendations.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center text-blue-600">
              <Lightbulb className="h-5 w-5 mr-2" />
              General Recommendations
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {parsed.recommendations.map((rec, index) => (
                <li key={index} className="flex items-start gap-2">
                  <div className="h-2 w-2 bg-blue-500 rounded-full mt-2 flex-shrink-0" />
                  <span className="text-sm text-slate-700">{rec}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Key Takeaways */}
      {parsed.keyTakeaways && parsed.keyTakeaways.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center text-green-600">
              <FileCheck className="h-5 w-5 mr-2" />
              Key Takeaways
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {parsed.keyTakeaways.map((takeaway, index) => (
                <li key={index} className="flex items-start gap-2">
                  <div className="h-2 w-2 bg-green-500 rounded-full mt-2 flex-shrink-0" />
                  <span className="text-sm text-slate-700">{takeaway}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Fallback for unstructured content */}
      {!parsed.executiveSummary && !parsed.disclaimer && !parsed.riskAssessment && 
       !parsed.clauseIssues && !parsed.omissions && !parsed.recommendations && !parsed.keyTakeaways && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center text-slate-900">
              <FileScan className="h-5 w-5 mr-2" />
              Contract Analysis
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="prose prose-sm max-w-none text-slate-700">
              <div className="whitespace-pre-line">{analysis}</div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

// Simplified contract form validation schema for MVP
const formSchema = z.object({
  name: z.string().min(1, "Contract name is required"),
  type: z.string().min(1, "Contract type is required"),
  counterpartyName: z.string().min(1, "Counterparty name is required"),
  startDate: z.date({
    required_error: "Start date is required",
  }),
  expiryDate: z.date({
    required_error: "Expiry date is required",
  }),
  value: z.coerce.number().optional(),
  currency: z.string().default("GBP"),
  notes: z.string().optional(),
  contractFile: z.any().optional(), // File input handling
  
  // Required fields for database
  companyId: z.number().optional(),
  createdBy: z.number().optional(),
  updatedBy: z.number().optional(),

  // Removing fields we don't need for MVP
  // counterpartyContact: z.string().optional(),  
  // counterpartyEmail: z.string().email().optional(),
  // counterpartyPhone: z.string().optional(),
  // paymentMilestones: z.array(z.any()).optional(),
  // autoRenew: z.boolean().default(false),
  // renewalPeriod: z.number().optional(),
  // renewalTerms: z.string().optional(),
});

// Contract status calculation
function calculateContractStatus(contract: Contract): "current" | "expiring_soon" | "expired" | "archived" {
  if (contract.status === "archived") {
    return "archived";
  }
  
  const today = new Date();
  
  // Handle both Date objects and string dates
  let expiryDate: Date;
  if (typeof contract.expiryDate === 'string') {
    expiryDate = new Date(contract.expiryDate);
  } else if (contract.expiryDate instanceof Date) {
    expiryDate = contract.expiryDate;
  } else {
    // Default to current date if somehow invalid
    console.warn("Invalid expiry date format in contract", contract);
    expiryDate = new Date();
  }
  
  const thirtyDaysFromNow = new Date();
  thirtyDaysFromNow.setDate(today.getDate() + 30);
  
  if (expiryDate < today) {
    return "expired";
  } else if (expiryDate <= thirtyDaysFromNow) {
    return "expiring_soon";
  } else {
    return "current";
  }
}

// Status badge component
function StatusBadge({ status }: { status: "current" | "expiring_soon" | "expired" | "archived" }) {
  switch (status) {
    case "current":
      return <Badge className="bg-green-600">Current</Badge>;
    case "expiring_soon":
      return <Badge variant="warning" className="flex items-center"><AlertTriangle className="h-3 w-3 mr-1" /> Renewal Due</Badge>;
    case "expired":
      return <Badge variant="destructive">Expired</Badge>;
    case "archived":
      return <Badge variant="outline">Archived</Badge>;
    default:
      return null;
  }
}

// Payment milestone component
function PaymentMilestoneFields({ control, register, watch }: { control: any; register: any; watch: any; }) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: "paymentMilestones",
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium">Payment Milestones</h3>
        <Button 
          type="button" 
          variant="ghost" 
          size="sm" 
          onClick={() => append({ date: undefined, amount: undefined, description: "", isPaid: false, paidDate: null })}
        >
          <Plus className="h-4 w-4 mr-1" /> Add Milestone
        </Button>
      </div>
      
      {fields.length === 0 ? (
        <p className="text-sm text-muted-foreground italic">No payment milestones defined</p>
      ) : (
        <div className="space-y-6">
          {fields.map((field, index) => (
            <div key={field.id} className="p-4 border rounded-md relative">
              <Button 
                type="button" 
                variant="ghost" 
                size="icon" 
                className="absolute top-2 right-2 h-6 w-6" 
                onClick={() => remove(index)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Controller
                  control={control}
                  name={`paymentMilestones.${index}.date`}
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>Due Date</FormLabel>
                      <DatePicker
                        date={field.value}
                        setDate={field.onChange}
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormItem>
                  <FormLabel>Amount</FormLabel>
                  <FormControl>
                    <Input 
                      type="number" 
                      step="0.01" 
                      placeholder="0.00"
                      {...register(`paymentMilestones.${index}.amount`)} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
                
                <FormItem className="md:col-span-2">
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="Milestone description"
                      {...register(`paymentMilestones.${index}.description`)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
                
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id={`paymentMilestones.${index}.isPaid`}
                    {...register(`paymentMilestones.${index}.isPaid`)}
                  />
                  <Label htmlFor={`paymentMilestones.${index}.isPaid`}>Payment Received</Label>
                </div>
                
                {watch(`paymentMilestones.${index}.isPaid`) && (
                  <Controller
                    control={control}
                    name={`paymentMilestones.${index}.paidDate`}
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel>Payment Date</FormLabel>
                        <DatePicker
                          date={field.value || undefined}
                          setDate={field.onChange}
                        />
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Contracts() {
  const { user } = useAuth();
  const { toast } = useToast();

  // Helper function to format analysis content
  const formatAnalysisContent = (content: string) => {
    return content.split('\n').map((line, index) => (
      <p key={index} className="mb-2">{line}</p>
    ));
  };

  // Helper function to download analysis as PDF
  const downloadAnalysisPDF = async () => {
    if (!contractAnalysis || !reviewingContract) return;
    
    try {
      // Create analysis report data
      const reportData = {
        contractName: reviewingContract.name,
        counterpartyName: reviewingContract.counterpartyName,
        analysisDate: new Date().toISOString().split('T')[0],
        reviewerAccount: `${user?.firstName} ${user?.lastName}` || user?.username || 'Unknown',
        aiProvider: contractAnalysis.provider === 'xai' ? 'Grok (xAI)' : 'ChatGPT (OpenAI)',
        reviewInstructions: reviewInstructions || 'General contract review',
        analysis: contractAnalysis.analysis,
        keyIssues: Array.isArray(contractAnalysis.keyIssues) ? contractAnalysis.keyIssues : [],
        recommendations: Array.isArray(contractAnalysis.recommendations) ? contractAnalysis.recommendations : []
      };

      const response = await apiRequest('POST', '/api/contracts/generate-analysis-pdf', reportData);
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `contract-analysis-${reviewingContract.name.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "Analysis downloaded",
        description: "Contract analysis report has been downloaded successfully.",
      });
    } catch (error) {
      console.error('Download error:', error);
      toast({
        title: "Download failed",
        description: "Could not download the analysis report.",
        variant: "destructive",
      });
    }
  };
  const [activeTab, setActiveTab] = useState<"all" | "current" | "expiring" | "expired" | "archived">("all");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedContract, setSelectedContract] = useState<Contract | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isArchiveDialogOpen, setIsArchiveDialogOpen] = useState(false);
  
  // Contract creation states
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [contractCreationStep, setContractCreationStep] = useState(1);
  const [selectedContractType, setSelectedContractType] = useState("");
  const [contractCreationData, setContractCreationData] = useState<{
    contractName?: string;
    counterpartyName?: string;
    value?: string;
    duration?: string;
    requirements?: string;
  }>({});
  const [generatedContract, setGeneratedContract] = useState("");
  const [isGeneratingContract, setIsGeneratingContract] = useState(false);
  const [isEditingContract, setIsEditingContract] = useState(false);
  
  // Format contract text with proper headings and structure
  const formatContractText = (text: string) => {
    if (!text) return text;
    
    return text
      .split('\n')
      .map((line, index) => {
        // Bold headings (lines with ** markers)
        if (line.includes('**') && line.trim().startsWith('**') && line.trim().endsWith('**')) {
          const cleanLine = line.replace(/\*\*/g, '');
          return (
            <div key={index} className="font-bold text-lg mt-4 mb-2 text-gray-900">
              {cleanLine}
            </div>
          );
        }
        // Section numbers and subsections
        else if (/^\d+\./.test(line.trim()) || /^\d+\.\d+/.test(line.trim())) {
          return (
            <div key={index} className="font-semibold mt-3 mb-1 text-gray-800">
              {line}
            </div>
          );
        }
        // Empty lines for spacing
        else if (line.trim() === '') {
          return <div key={index} className="h-2"></div>;
        }
        // Regular text
        else {
          return (
            <div key={index} className="mb-1 text-gray-700 leading-relaxed">
              {line}
            </div>
          );
        }
      });
  };
  
  // Contract types from the provided list
  const contractTypes = [
    { id: "shareholders", name: "Shareholders' Agreement", description: "Governs relations between shareholders" },
    { id: "employment", name: "Employment Contract", description: "Employee terms and conditions" },
    { id: "director", name: "Director's Service Agreement", description: "Director terms with fiduciary duties" },
    { id: "consultancy", name: "Consultancy Agreement", description: "Independent contractor services" },
    { id: "nda", name: "Non-Disclosure Agreement", description: "Confidentiality protection" },
    { id: "terms", name: "Terms & Conditions", description: "Standard sale/purchase terms" },
    { id: "services", name: "Master Services Agreement", description: "Framework for ongoing services" },
    { id: "supply", name: "Supply of Goods Agreement", description: "Product supply terms" },
    { id: "distribution", name: "Distribution Agreement", description: "Territory-based distribution" },
    { id: "agency", name: "Commercial Agency Agreement", description: "Agent representation terms" },
    { id: "ip-licence", name: "IP Licence Agreement", description: "Intellectual property licensing" },
    { id: "ip-assignment", name: "IP Assignment Agreement", description: "IP ownership transfer" },
    { id: "data-processing", name: "Data Processing Agreement", description: "GDPR-compliant data handling" },
    { id: "saas", name: "SaaS Subscription Agreement", description: "Software service terms" },
    { id: "manufacturing", name: "Manufacturing Agreement", description: "OEM production terms" },
    { id: "loan", name: "Loan Agreement", description: "Facility and repayment terms" },
    { id: "lease", name: "Commercial Lease", description: "Property rental agreement" },
    { id: "franchise", name: "Franchise Agreement", description: "Franchise operation terms" },
    { id: "joint-venture", name: "Joint Venture Agreement", description: "Collaboration framework" },
    { id: "sale-business", name: "Sale of Business Agreement", description: "Share or asset purchase" },
    { id: "investment", name: "Investment Term Sheet", description: "Investment terms outline" },
    { id: "founders", name: "Founders' Agreement", description: "Co-founder equity and roles" },
    { id: "convertible", name: "Convertible Loan Note", description: "Convertible financing terms" },
    { id: "website-terms", name: "Website Terms & Privacy Policy", description: "Digital platform terms" }
  ];
  
  // AI Provider type
  type AIProvider = 'xai' | 'openai';
  
  // Contract review states
  const [isReviewDialogOpen, setIsReviewDialogOpen] = useState(false);
  const [reviewingContract, setReviewingContract] = useState<Contract | null>(null);
  const [contractAnalysis, setContractAnalysis] = useState<ContractAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [selectedAIProvider, setSelectedAIProvider] = useState<AIProvider>('xai');
  
  // Contract review upload states
  const [isReviewUploadOpen, setIsReviewUploadOpen] = useState(false);
  const [reviewFile, setReviewFile] = useState<File | null>(null);
  const [reviewInstructions, setReviewInstructions] = useState("");
  
  // Contract rewrite states
  const [selectedAmendments, setSelectedAmendments] = useState<AmendmentSelection[]>([]);
  const [selectedOmissions, setSelectedOmissions] = useState<OmissionSelection[]>([]);
  const [isRewriting, setIsRewriting] = useState(false);
  
  // Generate scoped storage key for this contract (no fallback to prevent bleeding)
  const getStorageKey = () => {
    if (selectedContract) {
      return `rewrittenContract:${selectedContract.companyId}:${selectedContract.id}`;
    }
    return null;
  };
  
  // Persistent storage for rewritten contract (no initial value to prevent bleed)
  const [rewrittenContract, setRewrittenContract] = useState<string | null>(null);
  const [rewrittenContractTrigger, setRewrittenContractTrigger] = useState(0);
  
  // Backup storage using ref to bypass React state issues
  const rewrittenContractRef = useRef<string | null>(null);
  
  // Consolidated effect: clear state then restore from scoped storage if available
  useEffect(() => {
    // Clear previous state first
    setRewrittenContract(null);
    rewrittenContractRef.current = null;
    
    const storageKey = getStorageKey();
    console.log("🔄 Contract changed, key:", storageKey);
    
    if (storageKey) {
      let restored = false;
      try {
        const persisted = sessionStorage.getItem(storageKey);
        console.log("🏗️ Persisted contract found:", !!persisted);
        if (persisted) {
          console.log("🏗️ Restoring persisted contract to state");
          setRewrittenContract(persisted);
          rewrittenContractRef.current = persisted;
          restored = true;
        }
      } catch (e) {
        console.warn("⚠️ Failed to read from sessionStorage:", e);
      }
      
      // One-time migration: clean up legacy global key
      try {
        const legacyData = sessionStorage.getItem('rewrittenContract');
        if (legacyData) {
          console.log("🔄 Migrating legacy global key to scoped key");
          sessionStorage.setItem(storageKey, legacyData);
          sessionStorage.removeItem('rewrittenContract');
          if (!restored) {
            setRewrittenContract(legacyData);
            rewrittenContractRef.current = legacyData;
          }
        }
      } catch (e) {
        console.warn("⚠️ Failed to migrate legacy key:", e);
      }
    } else {
      console.log("🚫 No contract selected - no storage operations");
    }
    
    setRewrittenContractTrigger(prev => prev + 1);
  }, [selectedContract?.id]);
  
  // Debug effect to track rewrittenContract state changes
  useEffect(() => {
    console.log("🔥 useEffect: rewrittenContract state:", !!rewrittenContract, "Type:", typeof rewrittenContract);
    if (rewrittenContract) {
      console.log("🔥 useEffect: rewrittenContract has content! Length:", rewrittenContract.length);
    }
  }, [rewrittenContract]);
  
  // Fetch contracts
  const { data: contracts = [], isLoading } = useQuery<Contract[]>({
    queryKey: ["/api/contracts"],
    enabled: !!user,
  });
  
  // Fetch contract analyses
  const { data: contractAnalyses = [] } = useQuery<ContractAnalysis[]>({
    queryKey: ["/api/contract-analyses"],
    enabled: !!user,
  });

  // Create a map of contract IDs to their analyses for quick lookup
  const contractAnalysisMap = useMemo(() => {
    const map = new Map();
    if (contractAnalyses.length > 0) {
      contractAnalyses.forEach(analysis => {
        map.set(analysis.contractId, analysis);
      });
    }
    return map;
  }, [contractAnalyses]);
  
  // Filter contracts based on active tab
  const filteredContracts = contracts.filter(contract => {
    const status = calculateContractStatus(contract);
    switch (activeTab) {
      case "all": return true;
      case "current": return status === "current";
      case "expiring": return status === "expiring_soon";
      case "expired": return status === "expired";
      case "archived": return status === "archived";
      default: return true;
    }
  });
  
  // Count contracts by status
  const contractCounts = {
    all: contracts.length,
    current: contracts.filter(c => calculateContractStatus(c) === "current").length,
    expiring: contracts.filter(c => calculateContractStatus(c) === "expiring_soon").length,
    expired: contracts.filter(c => calculateContractStatus(c) === "expired").length,
    archived: contracts.filter(c => calculateContractStatus(c) === "archived").length,
  };
  
  // Simplified Add contract form for MVP
  const addForm = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      type: "",
      counterpartyName: "",
      startDate: new Date(),
      expiryDate: new Date(new Date().setMonth(new Date().getMonth() + 12)), // 1 year from now
      value: undefined,
      currency: "GBP",
      contractFile: undefined,
      notes: "",
      companyId: user?.companyId ?? undefined,
      createdBy: user?.id,
      updatedBy: user?.id,
    },
  });
  
  // Simplified edit contract form for MVP
  const editForm = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      type: "",
      counterpartyName: "",
      startDate: new Date(),
      expiryDate: new Date(new Date().setMonth(new Date().getMonth() + 12)), // 1 year from now
      value: undefined,
      currency: "GBP",
      contractFile: undefined,
      notes: "",
      companyId: user?.companyId ?? undefined,
      createdBy: user?.id,
      updatedBy: user?.id,
    },
  });
  
  // Simplified reset and initialize the edit form for MVP
  const initEditForm = (contract: Contract) => {
    // Only include the fields we need for our simplified form
    editForm.reset({
      name: contract.name,
      type: contract.type,
      counterpartyName: contract.counterpartyName,
      startDate: contract.startDate ? new Date(contract.startDate) : new Date(),
      expiryDate: contract.expiryDate ? new Date(contract.expiryDate) : new Date(),
      value: undefined,
      currency: contract.currency || "GBP",
      notes: contract.notes || "",
      companyId: user?.companyId ?? undefined,
      updatedBy: user?.id,
    });
  };
  
  // Create contract mutation
  const createContractMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      console.log("Submitting contract form data:", formData);
      const response = await apiRequest("POST", "/api/contracts", formData, true);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/contracts"] });
      setIsAddOpen(false);
      addForm.reset();
      toast({
        title: "Contract created",
        description: "The contract has been successfully created.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to create contract",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Update contract mutation
  const updateContractMutation = useMutation({
    mutationFn: async (data: { id: number; formData: FormData }) => {
      console.log("Updating contract with ID:", data.id);
      const response = await apiRequest("PUT", `/api/contracts/${data.id}`, data.formData, true);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/contracts"] });
      setIsEditOpen(false);
      setSelectedContract(null);
      toast({
        title: "Contract updated",
        description: "The contract has been successfully updated.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update contract",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Archive contract mutation
  const archiveContractMutation = useMutation({
    mutationFn: async (data: { id: number }) => {
      const formData = new FormData();
      formData.append("status", "archived");
      
      console.log("Archiving contract with ID:", data.id);
      const response = await apiRequest("PUT", `/api/contracts/${data.id}`, formData, true);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/contracts"] });
      setIsArchiveDialogOpen(false);
      setSelectedContract(null);
      toast({
        title: "Contract archived",
        description: "The contract has been archived successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to archive contract",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Delete contract mutation
  const deleteContractMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/contracts/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/contracts"] });
      setIsDeleteDialogOpen(false);
      setSelectedContract(null);
      toast({
        title: "Contract deleted",
        description: "The contract has been permanently deleted.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to delete contract",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Simplified form submission handler for MVP
  const onAddSubmit = (values: z.infer<typeof formSchema>) => {
    console.log("Form submitted with values:", values);
    
    try {
      const formData = new FormData();
      
      // Just create a simple FormData with the essential fields
      formData.append('name', values.name);
      formData.append('type', values.type);
      formData.append('counterpartyName', values.counterpartyName);
      
      // Format dates as ISO strings
      if (values.startDate instanceof Date) {
        formData.append('startDate', values.startDate.toISOString());
      }
      
      if (values.expiryDate instanceof Date) {
        formData.append('expiryDate', values.expiryDate.toISOString());
      }
      
      // Add optional fields if they exist - ensure value is a string
      if (values.value !== undefined && values.value !== null) {
        // Ensure value is properly sent as a string
        formData.append('value', values.value.toString());
      } else {
        // Don't send a value field at all
        console.log("Skipping empty value field");
      }
      
      formData.append('currency', values.currency || 'GBP');
      
      if (values.notes) {
        formData.append('notes', values.notes);
      }
      
      // Add file if provided
      if (values.contractFile instanceof FileList && values.contractFile.length > 0) {
        formData.append('contractFile', values.contractFile[0]);
      }
      
      // Set required metadata - ensure companyId is properly typed
      if (user?.companyId) {
        formData.append('companyId', user.companyId.toString());
      }
      
      if (user?.id) {
        formData.append('createdBy', user.id.toString());
        formData.append('updatedBy', user.id.toString());
      }
      
      // Set default status as current
      formData.append('status', 'current');
      
      // Debug log
      console.log("Submitting contract with data:");
      for (const entry of Array.from(formData.entries())) {
        console.log(`${entry[0]}: ${entry[1]}`);
      }
      
      createContractMutation.mutate(formData);
    } catch (error) {
      console.error("Error in form submission:", error);
      toast({
        title: "Form submission error",
        description: error instanceof Error ? error.message : "An unexpected error occurred",
        variant: "destructive",
      });
    }
  };
  
  // Simplified edit form submission handler for MVP
  const onEditSubmit = (values: z.infer<typeof formSchema>) => {
    if (!selectedContract) return;
    
    try {
      const formData = new FormData();
      
      // Calculate status based on expiry date but preserve archived status
      let status = "current";
      if (selectedContract.status === "archived") {
        status = "archived";
      } else {
        const expiryDate = values.expiryDate || new Date();
        const now = new Date();
        const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
        
        if (expiryDate <= now) {
          status = "expired";
        } else if (expiryDate <= thirtyDaysFromNow) {
          status = "expiring_soon";
        } else {
          status = "current";
        }
      }
      
      // Add essential fields
      formData.append('name', values.name);
      formData.append('type', values.type);
      formData.append('counterpartyName', values.counterpartyName);
      formData.append('status', status);
      
      // Format dates as ISO strings
      if (values.startDate instanceof Date) {
        formData.append('startDate', values.startDate.toISOString());
      }
      
      if (values.expiryDate instanceof Date) {
        formData.append('expiryDate', values.expiryDate.toISOString());
      }
      
      // Add optional fields if they exist - ensure value is a string
      if (values.value !== undefined && values.value !== null) {
        // Ensure value is properly sent as a string
        formData.append('value', values.value.toString());
      } else {
        // Don't send a value field at all
        console.log("Skipping empty value field in edit form");
      }
      
      formData.append('currency', values.currency || 'GBP');
      
      if (values.notes) {
        formData.append('notes', values.notes);
      }
      
      // Add file if provided
      if (values.contractFile instanceof FileList && values.contractFile.length > 0) {
        formData.append('contractFile', values.contractFile[0]);
      }
      
      // Set required metadata - ensure companyId is a number
      if (user?.companyId) {
        // Send companyId as a number, not as a string
        formData.append('companyId', user.companyId.toString());
      }
      
      if (user?.id) {
        formData.append('updatedBy', user.id.toString());
      }
      
      // Debug log
      console.log("Editing contract with data:");
      for (const entry of Array.from(formData.entries())) {
        console.log(`${entry[0]}: ${entry[1]}`);
      }
      
      // Call the API
      updateContractMutation.mutate({ 
        id: selectedContract.id, 
        formData 
      });
    } catch (error) {
      console.error("Error in edit form submission:", error);
      toast({
        title: "Error updating contract",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    }
  };
  
  // Download contract file
  const downloadContractFile = async (contract: Contract) => {
    if (!contract.contractFile) {
      toast({
        title: "No file available",
        description: "This contract does not have an associated file.",
        variant: "destructive",
      });
      return;
    }
    
    console.log("Starting download for contract file:", contract.contractFile);
    
    // Make sure we're using the correct path - when files are saved, they're saved relative to the project root
    let relativePath = contract.contractFile;
    
    // Handle various path formats to ensure reliability
    if (relativePath.startsWith('/')) {
      relativePath = relativePath.substring(1);
    }
    
    // If path doesn't include uploads/contracts, check if it's just the filename
    if (!relativePath.includes('uploads/contracts') && !relativePath.includes('uploads/')) {
      // It might be just a filename without the directory
      console.log("Path might be just a filename, trying to add directory prefix for download");
      relativePath = `uploads/contracts/${relativePath}`;
    }
    
    console.log("Attempting download using path:", relativePath);
    
    try {
      // Try direct download first
      const response = await fetch(`/api/documents/download?path=${encodeURIComponent(relativePath)}`);
      
      if (!response.ok) {
        console.error("Direct download failed with status:", response.status);
        console.log("Trying alternative download via contract ID API endpoint");
        
        // Try alternate API endpoint if direct download fails
        const altResponse = await fetch(`/api/contracts/${contract.id}/download`);
        if (!altResponse.ok) {
          console.error("Alternative download also failed with status:", altResponse.status);
          throw new Error(`Failed to download file: ${altResponse.statusText}`);
        }
        
        const blob = await altResponse.blob();
        console.log("File downloaded via contract API, size:", blob.size, "bytes");
        
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${contract.name.replace(/\s+/g, '_')}.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      } else {
        const blob = await response.blob();
        console.log("File downloaded successfully, size:", blob.size, "bytes");
        
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        // Extract the filename from the path and include the contract name
        const filename = relativePath.split('/').pop() || 'contract.pdf';
        a.download = `${contract.name.replace(/\s+/g, '_')}_${filename}`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      }
      
      toast({
        title: "Download successful",
        description: "The contract file has been downloaded.",
      });
    } catch (error) {
      console.error("Download error:", error);
      toast({
        title: "Download failed",
        description: error instanceof Error ? error.message : "Failed to download the contract file",
        variant: "destructive",
      });
    }
  };
  
  // Open contract file in new tab
  const viewContractFile = (contract: Contract) => {
    if (!contract.contractFile) {
      toast({
        title: "No file available",
        description: "This contract does not have an associated file.",
        variant: "destructive",
      });
      return;
    }
    
    console.log("Opening contract file at path:", contract.contractFile);
    
    // Make sure we're using the correct path - when files are saved, they're saved relative to the project root
    let relativePath = contract.contractFile;
    
    // Handle various path formats to ensure reliability
    if (relativePath.startsWith('/')) {
      relativePath = relativePath.substring(1);
    }
    
    // If path doesn't include uploads/contracts, check if it's just the filename
    if (!relativePath.includes('uploads/contracts') && !relativePath.includes('uploads/')) {
      // It might be just a filename without the directory
      console.log("Path might be just a filename, trying to add directory prefix");
      relativePath = `uploads/contracts/${relativePath}`;
    }
    
    console.log("Using adjusted path for viewing:", relativePath);
    window.open(`/api/documents/view?path=${encodeURIComponent(relativePath)}`, '_blank');
  };
  
  // Format currency
  const formatCurrency = (value: number | null | undefined, currency = "GBP") => {
    if (value === null || value === undefined) return "-";
    return new Intl.NumberFormat('en-GB', { 
      style: 'currency', 
      currency, 
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(value);
  };
  
  // Contract review mutation
  const reviewContractMutation = useMutation({
    mutationFn: async (contractId: number) => {
      setIsAnalyzing(true);
      const response = await apiRequest("POST", `/api/contracts/${contractId}/analyze?provider=${selectedAIProvider}`);
      return await response.json();
    },
    onSuccess: (data: ContractAnalysis) => {
      setContractAnalysis(data);
      setIsAnalyzing(false);
    },
    onError: (error: Error) => {
      setIsAnalyzing(false);
      toast({
        title: "Contract review failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Contract review upload mutation
  const reviewUploadMutation = useMutation({
    mutationFn: async ({ file, instructions }: { file: File; instructions: string }) => {
      setIsAnalyzing(true);
      const formData = new FormData();
      formData.append('contract', file);
      formData.append('instructions', instructions);
      formData.append('provider', selectedAIProvider);
      
      const response = await apiRequest("POST", "/api/contracts/review-upload", formData, true);
      return await response.json();
    },
    onSuccess: (data: ContractAnalysis) => {
      console.log("Contract analysis received:", data);
      setContractAnalysis(data);
      setIsAnalyzing(false);
      setIsReviewUploadOpen(false);
      setIsReviewDialogOpen(true);
      
      // Create a mock contract for display purposes when using upload review
      if (!reviewingContract) {
        const uploadedFileName = reviewFile?.name || "Uploaded Contract";
        setReviewingContract({
          id: 0,
          name: uploadedFileName.replace(/\.[^/.]+$/, ""), // Remove file extension
          type: "Other",
          counterpartyName: "Upload Review",
          startDate: new Date(),
          expiryDate: new Date(),
          currency: "GBP",
          companyId: user?.companyId || 1,
          createdAt: new Date(),
          updatedAt: new Date()
        } as Contract);
      }
      
      // Clear form
      setReviewFile(null);
      setReviewInstructions("");
    },
    onError: (error: Error) => {
      setIsAnalyzing(false);
      toast({
        title: "Contract review failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Contract rewrite mutation
  const contractRewriteMutation = useMutation({
    mutationFn: async ({
      originalContractContent,
      selectedAmendments,
      selectedOmissions,
      provider
    }: {
      originalContractContent: string;
      selectedAmendments: AmendmentSelection[];
      selectedOmissions: OmissionSelection[];
      provider: 'openai' | 'xai';
    }) => {
      setIsRewriting(true);
      const response = await apiRequest("POST", "/api/contracts/rewrite", {
        originalContractContent,
        selectedAmendments: selectedAmendments.filter(a => a.selected).map(a => ({
          clauseNumber: a.clauseNumber,
          proposedAmendment: a.proposedAmendment
        })),
        selectedOmissions: selectedOmissions.filter(o => o.selected).map(o => ({
          missingElement: o.missingElement,
          proposedSolution: o.proposedSolution
        })),
        provider
      });
      return await response.json();
    },
    onSuccess: (data) => {
      console.log("✅ SUCCESS: Contract rewrite completed!");
      console.log("✅ Data received:", data);
      console.log("✅ Has rewrittenContract?", !!data.rewrittenContract);
      
      if (data.rewrittenContract) {
        console.log("✅ Setting rewritten contract state...");
        console.log("✅ Data content preview:", data.rewrittenContract.substring(0, 200));
        
        // Persist to sessionStorage first (survives component re-mounting)
        const storageKey = getStorageKey();
        if (storageKey) {
          try {
            sessionStorage.setItem(storageKey, data.rewrittenContract);
            console.log("✅ Persisted to sessionStorage with key:", storageKey);
          } catch (e) {
            console.warn("⚠️ Failed to persist to sessionStorage:", e);
          }
        } else {
          console.warn("⚠️ Cannot persist - no contract selected");
        }
        
        // Set state and ref backup
        rewrittenContractRef.current = data.rewrittenContract;
        setRewrittenContract(data.rewrittenContract);
        setRewrittenContractTrigger(prev => prev + 1);
        setIsRewriting(false);
        
        console.log("✅ State set with trigger!");
        console.log("✅ Ref backup set:", !!rewrittenContractRef.current);
        console.log("✅ Total storage methods: sessionStorage + state + ref");
      }
      toast({
        title: "Contract rewritten successfully",
        description: "The contract has been updated with your selected amendments and omissions.",
      });
    },
    onError: (error: Error) => {
      setIsRewriting(false);
      toast({
        title: "Contract rewrite failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Check if a contract has an existing analysis
  const hasExistingAnalysis = (contractId: number): boolean => {
    return contractAnalysisMap.has(contractId);
  };
  
  // Handle viewing existing analysis
  const handleViewAnalysis = (contract: Contract) => {
    // Set the contract for viewing
    setReviewingContract(contract);
    setIsReviewDialogOpen(true);
    
    // Get the analysis from our map or fetch it
    const existingAnalysis = contractAnalysisMap.get(contract.id);
    if (existingAnalysis) {
      setContractAnalysis(existingAnalysis);
      setIsAnalyzing(false);
    } else {
      // Try fetching it from the server
      setIsAnalyzing(true);
      fetch(`/api/contracts/${contract.id}/analysis`)
        .then(response => {
          if (!response.ok) {
            throw new Error("Analysis not found");
          }
          return response.json();
        })
        .then(data => {
          setContractAnalysis(data);
          setIsAnalyzing(false);
        })
        .catch(error => {
          setIsAnalyzing(false);
          toast({
            title: "No analysis found",
            description: "This contract hasn't been analyzed yet. Try using the Review button.",
            variant: "destructive",
          });
        });
    }
  };

  // Handle contract review request
  const handleReviewContract = (contract: Contract) => {
    // Check if contract has a file
    if (!contract.contractFile) {
      toast({
        title: "No contract file",
        description: "This contract does not have an associated file for review. Please upload a PDF contract first.",
        variant: "destructive",
      });
      return;
    }
    
    // Set the contract for review
    setReviewingContract(contract);
    setContractAnalysis(null);
    setIsReviewDialogOpen(true);
    
    // Start the analysis
    reviewContractMutation.mutate(contract.id);
  };

  // Handle selections change from EnhancedAnalysisDisplay
  const handleSelectionsChange = (
    amendments: AmendmentSelection[], 
    omissions: OmissionSelection[]
  ) => {
    setSelectedAmendments(amendments);
    setSelectedOmissions(omissions);
  };

  // Handle contract rewrite
  const handleRewriteContract = () => {
    if (!contractAnalysis) {
      toast({
        title: "No analysis available",
        description: "Please analyze the contract first before rewriting.",
        variant: "destructive",
      });
      return;
    }
    

    const selectedAmendmentItems = selectedAmendments.filter(a => a.selected);
    const selectedOmissionItems = selectedOmissions.filter(o => o.selected);

    if (selectedAmendmentItems.length === 0 && selectedOmissionItems.length === 0) {
      toast({
        title: "No selections made",
        description: "Please select at least one amendment or omission to apply.",
        variant: "destructive",
      });
      return;
    }

    contractRewriteMutation.mutate({
      originalContractContent: contractAnalysis.originalContent || contractAnalysis.analysis, // Use original content if available, fallback to analysis
      selectedAmendments,
      selectedOmissions,
      provider: selectedAIProvider as 'openai' | 'xai'
    });
  };
  
  // Download contract analysis as PDF
  const downloadContractAnalysis = async () => {
    if (!contractAnalysis || !reviewingContract) return;
    
    try {
      // Create a formatted analysis text with disclaimer
      const analysisText = `
# Legal Review for: ${reviewingContract.name}
## Contract with: ${reviewingContract.counterpartyName}

${contractAnalysis.analysis}

${contractAnalysis.keyIssues && Array.isArray(contractAnalysis.keyIssues) && contractAnalysis.keyIssues.length > 0 ? 
`## Key Issues
${contractAnalysis.keyIssues.map((issue: string) => `- ${issue}`).join('\n')}` : ''}

${contractAnalysis.recommendations && Array.isArray(contractAnalysis.recommendations) && contractAnalysis.recommendations.length > 0 ? 
`## Recommendations
${contractAnalysis.recommendations.map((rec: string) => `- ${rec}`).join('\n')}` : ''}

---
DISCLAIMER: This is a draft review only. No liability is accepted with these results. For a full review consult with a lawyer.
`;
      
      // Create a blob and download it
      const blob = new Blob([analysisText], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${reviewingContract.name}-legal-review.txt`;
      document.body.appendChild(a);
      a.click();
      URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "Analysis downloaded",
        description: "The contract review has been downloaded successfully.",
      });
    } catch (error) {
      toast({
        title: "Download failed",
        description: "Failed to download the contract analysis.",
        variant: "destructive",
      });
    }
  };

  // Re-analyze the rewritten contract
  const handleReanalyzeContract = async (rewrittenContent: string) => {
    if (!reviewingContract) return;
    
    try {
      setContractAnalysis(null); // Clear existing analysis
      setIsAnalyzing(true);
      
      // Use the uploaded contract analysis service to analyze the rewritten content
      const response = await apiRequest("POST", "/api/contracts/analyze-text", {
        contractContent: rewrittenContent,
        contractName: `${reviewingContract.name} (Rewritten)`,
        provider: selectedAIProvider
      });

      const data = await response.json();
      setContractAnalysis(data);
      toast({
        title: "Contract re-analyzed",
        description: "The rewritten contract has been analyzed successfully.",
      });
    } catch (error) {
      console.error("Error re-analyzing contract:", error);
      toast({
        title: "Re-analysis failed",
        description: "Failed to re-analyze the rewritten contract.",
        variant: "destructive",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Download rewritten contract
  const downloadRewrittenContract = async (rewrittenContent: string, format: 'txt' | 'pdf' | 'docx' = 'pdf') => {
    if (!reviewingContract) return;
    
    try {
      if (format === 'txt') {
        // Download as text file
        const blob = new Blob([rewrittenContent], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${reviewingContract.name}-rewritten.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } else if (format === 'pdf') {
        // Generate and download PDF
        const response = await fetch('/api/contracts/generate-pdf', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            contractContent: rewrittenContent,
            contractName: reviewingContract.name
          }),
        });

        if (!response.ok) {
          throw new Error('Failed to generate PDF');
        }

        // Get the blob from response
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${reviewingContract.name}-rewritten.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } else if (format === 'docx') {
        // Generate and download Word document
        const response = await fetch('/api/contracts/generate-docx', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            contractContent: rewrittenContent,
            contractName: reviewingContract.name
          }),
        });

        if (!response.ok) {
          throw new Error('Failed to generate Word document');
        }

        // Get the blob from response
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${reviewingContract.name}-rewritten.docx`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
      
      toast({
        title: "Contract downloaded",
        description: `The rewritten contract has been downloaded as ${format.toUpperCase()} successfully.`,
      });
    } catch (error) {
      console.error("Error downloading contract:", error);
      toast({
        title: "Download failed",
        description: "Failed to download the rewritten contract.",
        variant: "destructive",
      });
    }
  };

  // Generate contract using OpenAI
  const generateContract = async (contractType: string, data: typeof contractCreationData) => {
    if (!user?.companyId) {
      toast({
        title: "Error",
        description: "Company information not available",
        variant: "destructive",
      });
      return;
    }

    setIsGeneratingContract(true);
    try {
      const response = await apiRequest("POST", "/api/generate-contract", {
        contractType,
        data,
        companyId: user.companyId
      });
      
      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.message || "Failed to generate contract");
      }
      
      setGeneratedContract(result.content);
      setContractCreationStep(3);
      
      toast({
        title: "Contract Generated",
        description: "Your contract has been generated successfully. Please review it carefully.",
      });
    } catch (error) {
      console.error("Error generating contract:", error);
      toast({
        title: "Generation Failed", 
        description: error instanceof Error ? error.message : "Failed to generate contract",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingContract(false);
    }
  };



  // Download generated contract
  const downloadContract = async (format: 'pdf' | 'docx') => {
    if (!generatedContract) return;
    
    const filename = `${contractCreationData.contractName || 'contract'}.${format}`;
    
    try {
      const response = await apiRequest("POST", "/api/generate-document", {
        content: generatedContract,
        format: format,
        filename: filename
      });
      
      if (response.ok) {
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        URL.revokeObjectURL(url);
        document.body.removeChild(a);
        
        toast({
          title: "Contract Downloaded",
          description: `Contract has been downloaded as ${filename}`,
        });
      } else {
        throw new Error('Download failed');
      }
    } catch (error) {
      console.error('Download error:', error);
      toast({
        title: "Download Failed",
        description: "Could not generate document. Please try again.",
        variant: "destructive",
      });
    }
  };
  
  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Contracts Management</h1>
          <p className="text-muted-foreground mt-1">
            Manage and track all your business contracts in one place
          </p>
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            onClick={() => setIsCreateDialogOpen(true)} 
            disabled={user?.role === "viewer"}
          >
            <FileText className="mr-2 h-4 w-4" /> Create Contract
          </Button>
          <Button 
            variant="outline" 
            onClick={() => setIsReviewUploadOpen(true)} 
            disabled={user?.role === "viewer"}
          >
            <FileCheck className="mr-2 h-4 w-4" /> Review Contract
          </Button>
          <Button onClick={() => setIsAddOpen(true)} disabled={user?.role === "viewer"}>
            <Plus className="mr-2 h-4 w-4" /> Add Contract
          </Button>
        </div>
      </div>
      
      <Tabs defaultValue="all" value={activeTab} onValueChange={(value) => setActiveTab(value as any)}>
        <TabsList className="mb-4">
          <TabsTrigger value="all">
            All ({contractCounts.all})
          </TabsTrigger>
          <TabsTrigger value="current">
            Current ({contractCounts.current})
          </TabsTrigger>
          <TabsTrigger value="expiring">
            Renewal Due ({contractCounts.expiring})
          </TabsTrigger>
          <TabsTrigger value="expired">
            Expired ({contractCounts.expired})
          </TabsTrigger>
          <TabsTrigger value="archived">
            Archived ({contractCounts.archived})
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value={activeTab} className="mt-0">
          {isLoading ? (
            <div className="flex justify-center items-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : filteredContracts.length === 0 ? (
            <Card>
              <CardContent className="pt-6 pb-4 text-center">
                <FileText className="h-12 w-12 mx-auto text-muted-foreground opacity-50 mb-3" />
                <CardTitle className="text-lg font-medium mb-2">No contracts found</CardTitle>
                <CardDescription>
                  {activeTab === "all" 
                    ? "You haven't added any contracts yet. Click 'Add Contract' to get started." 
                    : `No contracts in the ${activeTab.replace('_', ' ')} category.`}
                </CardDescription>
              </CardContent>
            </Card>
          ) : (
            <div className="overflow-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Counterparty</TableHead>
                    <TableHead>Expiry Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-[160px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredContracts.map((contract) => {
                    const status = calculateContractStatus(contract);
                    return (
                      <TableRow key={contract.id}>
                        <TableCell className="font-medium">{contract.name}</TableCell>
                        <TableCell>{contract.type}</TableCell>
                        <TableCell>{contract.counterpartyName}</TableCell>
                        <TableCell>{format(new Date(contract.expiryDate), "MMM d, yyyy")}</TableCell>
                        <TableCell>
                          <StatusBadge status={status} />
                        </TableCell>
                        <TableCell>
                          <div className="flex space-x-1">
                            {/* View contract file */}
                            {contract.contractFile && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => viewContractFile(contract)}
                                title="View"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                            )}
                            
                            {/* Download contract file */}
                            {contract.contractFile && (
                              <Button 
                                variant="ghost"
                                size="icon"
                                onClick={() => downloadContractFile(contract)}
                                title="Download"
                              >
                                <Download className="h-4 w-4" />
                              </Button>
                            )}
                            
                            {/* Review contract with AI */}
                            {contract.contractFile && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleReviewContract(contract)}
                                title="Review"
                              >
                                <FileScan className="h-4 w-4" />
                              </Button>
                            )}
                            
                            {/* View existing analysis (if any) */}
                            {hasExistingAnalysis(contract.id) && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleViewAnalysis(contract)}
                                title="View Analysis"
                              >
                                <FileSearch className="h-4 w-4" />
                              </Button>
                            )}
                            
                            {user?.role !== "viewer" && (
                              <>
                                {/* Edit contract */}
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => {
                                    setSelectedContract(contract);
                                    initEditForm(contract);
                                    setIsEditOpen(true);
                                  }}
                                  title="Edit"
                                  disabled={contract.status === "archived"}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                
                                {/* Archive contract */}
                                {contract.status !== "archived" && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => {
                                      setSelectedContract(contract);
                                      setIsArchiveDialogOpen(true);
                                    }}
                                    title="Archive"
                                  >
                                    <Archive className="h-4 w-4" />
                                  </Button>
                                )}
                                
                                {/* Delete contract */}
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => {
                                    setSelectedContract(contract);
                                    setIsDeleteDialogOpen(true);
                                  }}
                                  title="Delete"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>
      
      {/* Add Contract Sheet */}
      <Sheet open={isAddOpen} onOpenChange={setIsAddOpen}>
        <SheetContent side="right" className="w-full max-w-3xl sm:max-w-xl md:max-w-2xl lg:max-w-3xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Add New Contract</SheetTitle>
          </SheetHeader>
          
          <Form {...addForm}>
            <form onSubmit={addForm.handleSubmit(onAddSubmit)} className="space-y-6 py-6">
              <ScrollArea className="h-[calc(100vh-180px)] pr-4">
                <div className="space-y-6">
                  {/* Basic Contract Info */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={addForm.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Contract Name*</FormLabel>
                          <FormControl>
                            <Input placeholder="Contract name" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={addForm.control}
                      name="type"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Contract Type*</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select contract type" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="Lease/Rental">Lease/Rental</SelectItem>
                              <SelectItem value="Marketing/Agency">Marketing/Agency</SelectItem>
                              <SelectItem value="Accounting/Financial">Accounting/Financial</SelectItem>
                              <SelectItem value="Consulting">Consulting</SelectItem>
                              <SelectItem value="Customer Agreement">Customer Agreement</SelectItem>
                              <SelectItem value="Supply Chain">Supply Chain</SelectItem>
                              <SelectItem value="SaaS/Software">SaaS/Software</SelectItem>
                              <SelectItem value="Employment">Employment</SelectItem>
                              <SelectItem value="Maintenance">Maintenance</SelectItem>
                              <SelectItem value="Insurance">Insurance</SelectItem>
                              <SelectItem value="Legal Services">Legal Services</SelectItem>
                              <SelectItem value="Other">Other</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  {/* Simplified Counterparty - Just Name */}
                  <div>
                    <h3 className="text-lg font-medium">Counterparty Information</h3>
                    <FormField
                      control={addForm.control}
                      name="counterpartyName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Counterparty Name*</FormLabel>
                          <FormControl>
                            <Input placeholder="Name of the other party" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  {/* Contract Dates */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-medium">Contract Duration</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        control={addForm.control}
                        name="startDate"
                        render={({ field }) => (
                          <FormItem className="flex flex-col">
                            <FormLabel>Start Date*</FormLabel>
                            <DatePicker
                              date={field.value}
                              setDate={field.onChange}
                            />
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={addForm.control}
                        name="expiryDate"
                        render={({ field }) => (
                          <FormItem className="flex flex-col">
                            <FormLabel>Expiry Date*</FormLabel>
                            <DatePicker
                              date={field.value}
                              setDate={field.onChange}
                            />
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                  
                  {/* Simple Value and Currency */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-medium">Financial Details</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        control={addForm.control}
                        name="value"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Contract Value</FormLabel>
                            <FormControl>
                              <Input type="number" step="0.01" placeholder="Value" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={addForm.control}
                        name="currency"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Currency</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select currency" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="GBP">GBP - British Pound</SelectItem>
                                <SelectItem value="USD">USD - US Dollar</SelectItem>
                                <SelectItem value="EUR">EUR - Euro</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                  
                  {/* File Upload */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-medium">Document Upload</h3>
                    <FormField
                      control={addForm.control}
                      name="contractFile"
                      render={({ field: { value, onChange, ...fieldProps } }) => (
                        <FormItem>
                          <FormLabel>Contract File</FormLabel>
                          <FormControl>
                            <Input
                              type="file"
                              accept=".pdf,.doc,.docx"
                              onChange={(e) => {
                                console.log("File input changed:", e.target.files);
                                onChange(e.target.files);
                              }}
                              {...fieldProps}
                            />
                          </FormControl>
                          <FormDescription>
                            Upload the contract document (PDF, DOC, or DOCX format)
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  {/* Notes */}
                  <FormField
                    control={addForm.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notes</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Additional notes about the contract"
                            className="min-h-[100px]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </ScrollArea>
              
              <SheetFooter className="pt-2">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => {
                    addForm.reset();
                    setIsAddOpen(false);
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={createContractMutation.isPending}>
                  {createContractMutation.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Create Contract
                </Button>
              </SheetFooter>
            </form>
          </Form>
        </SheetContent>
      </Sheet>
      
      {/* Edit Contract Sheet */}
      <Sheet open={isEditOpen} onOpenChange={setIsEditOpen}>
        <SheetContent side="right" className="w-full max-w-3xl sm:max-w-xl md:max-w-2xl lg:max-w-3xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Edit Contract</SheetTitle>
          </SheetHeader>
          
          <Form {...editForm}>
            <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="space-y-6 py-6">
              <ScrollArea className="h-[calc(100vh-180px)] pr-4">
                <div className="space-y-6">
                  {/* Basic Contract Info */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={editForm.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Contract Name*</FormLabel>
                          <FormControl>
                            <Input placeholder="Contract name" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={editForm.control}
                      name="type"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Contract Type*</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select contract type" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="Lease/Rental">Lease/Rental</SelectItem>
                              <SelectItem value="Marketing/Agency">Marketing/Agency</SelectItem>
                              <SelectItem value="Accounting/Financial">Accounting/Financial</SelectItem>
                              <SelectItem value="Consulting">Consulting</SelectItem>
                              <SelectItem value="Customer Agreement">Customer Agreement</SelectItem>
                              <SelectItem value="Supply Chain">Supply Chain</SelectItem>
                              <SelectItem value="SaaS/Software">SaaS/Software</SelectItem>
                              <SelectItem value="Employment">Employment</SelectItem>
                              <SelectItem value="Maintenance">Maintenance</SelectItem>
                              <SelectItem value="Insurance">Insurance</SelectItem>
                              <SelectItem value="Legal Services">Legal Services</SelectItem>
                              <SelectItem value="Other">Other</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  {/* Simplified Counterparty - Just Name */}
                  <div>
                    <h3 className="text-lg font-medium">Counterparty Information</h3>
                    <FormField
                      control={editForm.control}
                      name="counterpartyName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Counterparty Name*</FormLabel>
                          <FormControl>
                            <Input placeholder="Name of the other party" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  {/* Contract Dates */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-medium">Contract Duration</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        control={editForm.control}
                        name="startDate"
                        render={({ field }) => (
                          <FormItem className="flex flex-col">
                            <FormLabel>Start Date*</FormLabel>
                            <DatePicker
                              date={field.value}
                              setDate={field.onChange}
                            />
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={editForm.control}
                        name="expiryDate"
                        render={({ field }) => (
                          <FormItem className="flex flex-col">
                            <FormLabel>Expiry Date*</FormLabel>
                            <DatePicker
                              date={field.value}
                              setDate={field.onChange}
                            />
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                  
                  {/* Simple Value and Currency */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-medium">Financial Details</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        control={editForm.control}
                        name="value"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Contract Value</FormLabel>
                            <FormControl>
                              <Input 
                                type="number" 
                                step="0.01" 
                                placeholder="Value" 
                                {...field}
                                value={field.value ?? ''}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={editForm.control}
                        name="currency"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Currency</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select currency" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="GBP">GBP - British Pound</SelectItem>
                                <SelectItem value="USD">USD - US Dollar</SelectItem>
                                <SelectItem value="EUR">EUR - Euro</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                  
                  {/* Contract File Section */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-medium">Contract File</h3>
                    {selectedContract && selectedContract.contractFile && (
                      <div className="flex items-center gap-2 mb-2">
                        <FileText className="h-5 w-5 text-muted-foreground" />
                        <span className="text-sm">{selectedContract.contractFile.split('/').pop()}</span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => viewContractFile(selectedContract)}
                        >
                          View
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => downloadContractFile(selectedContract)}
                        >
                          Download
                        </Button>
                      </div>
                    )}
                    
                    <FormField
                      control={editForm.control}
                      name="contractFile"
                      render={({ field: { value, onChange, ...fieldProps } }) => (
                        <FormItem>
                          <FormLabel>Replace Contract File</FormLabel>
                          <FormControl>
                            <Input
                              type="file"
                              accept=".pdf,.doc,.docx"
                              onChange={(e) => onChange(e.target.files)}
                              {...fieldProps}
                            />
                          </FormControl>
                          <FormDescription>
                            Upload a new contract document (PDF, DOC, or DOCX format)
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  {/* Notes */}
                  <FormField
                    control={editForm.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notes</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Additional notes about the contract"
                            className="min-h-[100px]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </ScrollArea>
              
              <SheetFooter className="pt-2">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => {
                    setIsEditOpen(false);
                    setSelectedContract(null);
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={updateContractMutation.isPending}>
                  {updateContractMutation.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Save Changes
                </Button>
              </SheetFooter>
            </form>
          </Form>
        </SheetContent>
      </Sheet>
      
      {/* Archive Confirmation Dialog */}
      <Dialog open={isArchiveDialogOpen} onOpenChange={setIsArchiveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Archive Contract</DialogTitle>
            <DialogDescription>
              Are you sure you want to archive this contract? Archived contracts will no longer appear in the main contract list but can still be viewed in the archive.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsArchiveDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="default"
              onClick={() => selectedContract && archiveContractMutation.mutate({ id: selectedContract.id })}
              disabled={archiveContractMutation.isPending}
            >
              {archiveContractMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Archive
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Contract</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this contract? This action cannot be undone and all associated data will be permanently removed.
            </DialogDescription>
          </DialogHeader>
          <Alert variant="destructive" className="mt-4">
            <AlertTriangle className="h-4 w-4 mr-2" />
            <AlertDescription>
              This will permanently delete the contract and any uploaded files.
            </AlertDescription>
          </Alert>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => selectedContract && deleteContractMutation.mutate(selectedContract.id)}
              disabled={deleteContractMutation.isPending}
            >
              {deleteContractMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Contract Review Dialog */}
      <Dialog 
        open={isReviewDialogOpen} 
        onOpenChange={(open) => {
          if (!open) {
            setIsReviewDialogOpen(false);
            setReviewingContract(null);
            setContractAnalysis(null);
            setSelectedAmendments([]);
            setSelectedOmissions([]);
          }
        }}
      >
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileScan className="h-5 w-5" />
              Contract Review
            </DialogTitle>
            <DialogDescription>
              AI-powered analysis of your contract to identify key terms, potential issues, and recommendations.
            </DialogDescription>
          </DialogHeader>
          
          {reviewingContract && (
            <div className="space-y-6">
              {/* Contract Details */}
              <div className="bg-muted/50 rounded-lg p-4">
                <h3 className="font-medium text-lg">{reviewingContract.name}</h3>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-2 text-sm">
                  <div>
                    <span className="text-muted-foreground">Type:</span> {reviewingContract.type}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Counterparty:</span> {reviewingContract.counterpartyName}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Start Date:</span> {format(new Date(reviewingContract.startDate), "MMM d, yyyy")}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Expiry Date:</span> {format(new Date(reviewingContract.expiryDate), "MMM d, yyyy")}
                  </div>
                </div>
              </div>
              
              {/* Hidden AI Provider Selector */}
              {isAnalyzing || !contractAnalysis ? (
                <div className="flex items-center justify-end">
                  <div className="hidden">
                    <Select 
                      value={selectedAIProvider} 
                      onValueChange={(value: AIProvider) => setSelectedAIProvider(value)}
                      disabled={isAnalyzing}
                    >
                      <SelectTrigger className="w-[180px]">
                        <SelectValue placeholder="Select AI Provider" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="xai">Grok (xAI)</SelectItem>
                        <SelectItem value="openai">ChatGPT (OpenAI)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {isAnalyzing ? null : (
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => reviewContractMutation.mutate(reviewingContract.id)}
                      disabled={isAnalyzing}
                    >
                      <FileScan className="h-4 w-4 mr-2" />
                      Analyze Contract
                    </Button>
                  )}
                </div>
              ) : null}
              
              {/* Loading State */}
              {isAnalyzing && (
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
                  <p className="text-center text-muted-foreground">
                    Analyzing your contract. This may take a minute...
                  </p>
                </div>
              )}
              
              {/* Analysis Results */}
              {contractAnalysis && !isAnalyzing && (
                <div className="space-y-6">
                  {/* Analysis Header */}
                  <div className="bg-gradient-to-r from-slate-50 to-slate-100 border rounded-lg p-6">
                    <div>
                      <h3 className="text-lg font-semibold text-slate-900">Contract Analysis Complete</h3>
                      <p className="text-sm text-slate-600">
                        Analysis provided by {contractAnalysis.provider === 'xai' ? 'Grok (xAI)' : 'ChatGPT (OpenAI)'}
                      </p>
                    </div>
                  </div>
                  
                  {/* Enhanced Structured Analysis Content */}
                  <div>
                    <EnhancedAnalysisDisplay 
                      analysis={contractAnalysis.analysis} 
                      allowSelection={true}
                      onSelectionsChange={handleSelectionsChange}
                    />
                  </div>
                  
                  {/* Key Issues and Recommendations Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Key Issues */}
                    {(() => {
                      const keyIssues = contractAnalysis.keyIssues as string[] | null;
                      return keyIssues && Array.isArray(keyIssues) && keyIssues.length > 0 ? (
                        <Card>
                          <CardHeader className="pb-3">
                            <CardTitle className="flex items-center text-amber-600">
                              <FileWarning className="h-5 w-5 mr-2" />
                              Key Issues
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            <ul className="space-y-3">
                              {keyIssues.map((issue, index) => (
                                <li key={index} className="flex items-start gap-2">
                                  <div className="h-2 w-2 bg-amber-500 rounded-full mt-2 flex-shrink-0" />
                                  <span className="text-sm text-slate-700">{issue}</span>
                                </li>
                              ))}
                            </ul>
                          </CardContent>
                        </Card>
                      ) : null;
                    })()}
                    
                    {/* Recommendations */}
                    {(() => {
                      const recommendations = contractAnalysis.recommendations as string[] | null;
                      return recommendations && Array.isArray(recommendations) && recommendations.length > 0 ? (
                        <Card>
                          <CardHeader className="pb-3">
                            <CardTitle className="flex items-center text-blue-600">
                              <Lightbulb className="h-5 w-5 mr-2" />
                              Recommendations
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            <ul className="space-y-3">
                              {recommendations.map((recommendation, index) => (
                                <li key={index} className="flex items-start gap-2">
                                  <div className="h-2 w-2 bg-blue-500 rounded-full mt-2 flex-shrink-0" />
                                  <span className="text-sm text-slate-700">{recommendation}</span>
                                </li>
                              ))}
                            </ul>
                          </CardContent>
                        </Card>
                      ) : null;
                    })()}
                  </div>
                </div>
              )}

              {/* Rewritten Contract Display - Independent of analysis state */}
              {(() => {
                const storageKey = getStorageKey();
                const hasState = !!rewrittenContract;
                const hasRef = !!rewrittenContractRef.current;
                // Only read sessionStorage if we have a valid key
                const sessionData = storageKey ? sessionStorage.getItem(storageKey) : null;
                const hasSessionStorage = !!sessionData;
                const displayContent = rewrittenContract || rewrittenContractRef.current || sessionData || "";
                console.log("🔍 RENDER: state:", hasState, "ref:", hasRef, "session:", hasSessionStorage, "key:", storageKey, "trigger:", rewrittenContractTrigger);
                return displayContent;
              })() && (
                <Card className="mt-6" data-testid="rewritten-contract-section">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center text-green-600">
                      <FileCheck className="h-5 w-5 mr-2" />
                      Rewritten Contract
                    </CardTitle>
                    <CardDescription>
                      The contract has been updated with your selected amendments and omissions.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="bg-slate-50 p-4 rounded-lg max-h-96 overflow-y-auto">
                      <pre className="whitespace-pre-wrap text-sm text-slate-700">
                        {rewrittenContract || rewrittenContractRef.current || (getStorageKey() ? sessionStorage.getItem(getStorageKey()) : null) || ""}
                      </pre>
                    </div>
                    <div className="mt-4 flex gap-2">
                      <Button
                        onClick={() => {
                          const storageKey = getStorageKey();
                          const content = rewrittenContract || rewrittenContractRef.current || (storageKey ? sessionStorage.getItem(storageKey) : null) || "";
                          handleReanalyzeContract(content);
                        }}
                        variant="outline"
                        size="sm"
                        data-testid="button-reanalyze-contract"
                      >
                        <RotateCcw className="h-4 w-4 mr-2" />
                        Re-analyze Contract
                      </Button>
                      <Button
                        onClick={() => {
                          const storageKey = getStorageKey();
                          if (storageKey) {
                            sessionStorage.removeItem(storageKey);
                          }
                          setRewrittenContract(null);
                          rewrittenContractRef.current = null;
                          setRewrittenContractTrigger(prev => prev + 1);
                          console.log("🗑️ Cleared rewritten contract data for key:", storageKey);
                        }}
                        variant="outline"
                        size="sm"
                        data-testid="button-clear-contract"
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Clear Rewritten Contract
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            data-testid="button-download-rewritten"
                          >
                            <Download className="h-4 w-4 mr-2" />
                            Download
                            <ChevronDown className="h-4 w-4 ml-2" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem 
                            onClick={() => downloadRewrittenContract(rewrittenContract || "", 'pdf')}
                            data-testid="download-pdf-option"
                          >
                            <FileText className="h-4 w-4 mr-2" />
                            Download as PDF
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={() => downloadRewrittenContract(rewrittenContract || "", 'docx')}
                            data-testid="download-docx-option"
                          >
                            <FileText className="h-4 w-4 mr-2" />
                            Download as Word
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={() => downloadRewrittenContract(rewrittenContract || "", 'txt')}
                            data-testid="download-txt-option"
                          >
                            <FileText className="h-4 w-4 mr-2" />
                            Download as Text
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
          
          {/* Dialog Footer */}
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setIsReviewDialogOpen(false);
                setReviewingContract(null);
                setContractAnalysis(null);
                setSelectedAmendments([]);
                setSelectedOmissions([]);
              }}
            >
              Close
            </Button>
            {contractAnalysis && (
              <Button
                onClick={() => downloadAnalysisPDF()}
                disabled={!contractAnalysis}
              >
                <Download className="mr-2 h-4 w-4" />
                Download Analysis
              </Button>
            )}
            {contractAnalysis && (
              <Button
                onClick={handleRewriteContract}
                disabled={!contractAnalysis || isRewriting || (selectedAmendments.filter(a => a.selected).length === 0 && selectedOmissions.filter(o => o.selected).length === 0)}
                variant="default"
                data-testid="button-rewrite-contract"
              >
                {isRewriting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Rewriting...
                  </>
                ) : (
                  <>
                    <Pencil className="mr-2 h-4 w-4" />
                    Rewrite Contract
                  </>
                )}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Contract Creation Wizard Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Contract - Step {contractCreationStep} of 3</DialogTitle>
            <DialogDescription>
              Generate a professional contract tailored to your business needs using AI assistance.
            </DialogDescription>
          </DialogHeader>

          {contractCreationStep === 1 && (
            <div className="space-y-6">
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                <div className="flex">
                  <AlertTriangle className="h-5 w-5 text-amber-600 mr-2 mt-0.5" />
                  <div className="text-sm text-amber-800">
                    <strong>Important Legal Notice:</strong> This tool generates draft contracts only. 
                    All contracts should be reviewed by qualified legal counsel before use. 
                    We accept no liability for the generated content.
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-lg font-medium mb-4">Select Contract Type</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {contractTypes.map((type) => (
                    <div
                      key={type.id}
                      className={`p-4 border rounded-lg cursor-pointer transition-all ${
                        selectedContractType === type.id
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                      onClick={() => setSelectedContractType(type.id)}
                    >
                      <h4 className="font-medium text-sm">{type.name}</h4>
                      <p className="text-xs text-gray-600 mt-1">{type.description}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  onClick={() => setContractCreationStep(2)}
                  disabled={!selectedContractType}
                >
                  Next: Enter Details
                </Button>
              </div>
            </div>
          )}

          {contractCreationStep === 2 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-medium mb-4">Contract Details</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Contract Name</label>
                    <input
                      type="text"
                      className="w-full p-2 border rounded-md"
                      placeholder="e.g., Marketing Services Agreement"
                      value={contractCreationData.contractName || ''}
                      onChange={(e) => setContractCreationData({
                        ...contractCreationData,
                        contractName: e.target.value
                      })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Other Party Name</label>
                    <input
                      type="text"
                      className="w-full p-2 border rounded-md"
                      placeholder="e.g., ABC Marketing Ltd"
                      value={contractCreationData.counterpartyName || ''}
                      onChange={(e) => setContractCreationData({
                        ...contractCreationData,
                        counterpartyName: e.target.value
                      })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Contract Value (optional)</label>
                    <input
                      type="number"
                      className="w-full p-2 border rounded-md"
                      placeholder="e.g., 10000"
                      value={contractCreationData.value || ''}
                      onChange={(e) => setContractCreationData({
                        ...contractCreationData,
                        value: e.target.value
                      })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Duration</label>
                    <input
                      type="text"
                      className="w-full p-2 border rounded-md"
                      placeholder="e.g., 12 months"
                      value={contractCreationData.duration || ''}
                      onChange={(e) => setContractCreationData({
                        ...contractCreationData,
                        duration: e.target.value
                      })}
                    />
                  </div>
                </div>
                <div className="mt-4">
                  <label className="block text-sm font-medium mb-2">Additional Requirements</label>
                  <textarea
                    className="w-full p-2 border rounded-md h-24"
                    placeholder="Describe any specific terms, conditions, or requirements for this contract..."
                    value={contractCreationData.requirements || ''}
                    onChange={(e) => setContractCreationData({
                      ...contractCreationData,
                      requirements: e.target.value
                    })}
                  />
                </div>
              </div>

              <div className="flex justify-between">
                <Button
                  variant="outline"
                  onClick={() => setContractCreationStep(1)}
                >
                  Back
                </Button>
                <Button
                  onClick={() => generateContract(selectedContractType, contractCreationData)}
                  disabled={!contractCreationData.contractName || !contractCreationData.counterpartyName || isGeneratingContract}
                >
                  {isGeneratingContract ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Generating Contract...
                    </>
                  ) : (
                    'Generate Contract'
                  )}
                </Button>
              </div>
            </div>
          )}

          {contractCreationStep === 3 && (
            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-medium">Generated Contract</h3>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditingContract(!isEditingContract)}
                  >
                    {isEditingContract ? 'Save Changes' : 'Edit Contract'}
                  </Button>
                </div>
                
                <div className="bg-gray-50 border rounded-lg p-4 max-h-96 overflow-y-auto">
                  {isEditingContract ? (
                    <div className="relative">
                      <textarea
                        value={generatedContract}
                        onChange={(e) => setGeneratedContract(e.target.value)}
                        className="w-full h-80 p-4 border border-gray-300 rounded-lg font-mono text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Edit your contract here..."
                        style={{ 
                          fontFamily: 'Monaco, Consolas, "Courier New", monospace',
                          lineHeight: '1.5',
                          backgroundColor: 'white'
                        }}
                      />
                      <div className="absolute bottom-2 right-2 text-xs text-gray-500">
                        Use **text** for bold headings
                      </div>
                    </div>
                  ) : (
                    <div 
                      className="text-sm cursor-pointer hover:bg-gray-100 p-2 rounded transition-colors"
                      onClick={() => setIsEditingContract(true)}
                      title="Click to edit contract"
                    >
                      {formatContractText(generatedContract)}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-between">
                <Button
                  variant="outline"
                  onClick={() => setContractCreationStep(2)}
                >
                  Back
                </Button>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => downloadContract('pdf')}
                  >
                    <Download className="mr-2 h-4 w-4" />
                    Download PDF
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => downloadContract('docx')}
                  >
                    <Download className="mr-2 h-4 w-4" />
                    Download Word
                  </Button>
                  <Button
                    onClick={() => {
                      setIsCreateDialogOpen(false);
                      setContractCreationStep(1);
                      setSelectedContractType('');
                      setContractCreationData({});
                      setGeneratedContract('');
                      setIsEditingContract(false);
                    }}
                  >
                    Done
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Contract Review Upload Modal */}
      <Dialog open={isReviewUploadOpen} onOpenChange={setIsReviewUploadOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileCheck className="h-5 w-5" />
              Review Contract
            </DialogTitle>
            <DialogDescription>
              Upload a contract (PDF or Word document) for AI-powered legal review and analysis.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6">
            {/* File Upload Section */}
            <div className="space-y-4">
              <Label htmlFor="contract-file" className="text-base font-medium">
                Contract File
              </Label>
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                <input
                  id="contract-file"
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      if (file.size > 10 * 1024 * 1024) { // 10MB limit
                        toast({
                          title: "File too large",
                          description: "Please upload a file smaller than 10MB.",
                          variant: "destructive",
                        });
                        return;
                      }
                      setReviewFile(file);
                    }
                  }}
                  className="hidden"
                />
                <label htmlFor="contract-file" className="cursor-pointer">
                  <div className="space-y-2">
                    <FileText className="h-12 w-12 text-gray-400 mx-auto" />
                    <div className="text-sm text-gray-600">
                      <span className="font-medium text-blue-600 hover:text-blue-500">
                        Click to upload
                      </span>{" "}
                      or drag and drop
                    </div>
                    <div className="text-xs text-gray-500">
                      PDF, DOC, or DOCX (max 10MB)
                    </div>
                  </div>
                </label>
              </div>
              
              {reviewFile && (
                <div className="flex items-start gap-2 p-3 bg-green-50 border border-green-200 rounded-lg overflow-hidden">
                  <FileText className="h-4 w-4 text-green-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0 overflow-hidden">
                    <span className="text-sm font-medium text-green-800 block break-words break-all">
                      {reviewFile.name}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setReviewFile(null)}
                    className="flex-shrink-0 h-6 w-6 p-0 text-green-600 hover:text-green-800"
                  >
                    ×
                  </Button>
                </div>
              )}
            </div>

            {/* Review Instructions */}
            <div className="space-y-4">
              <Label htmlFor="review-instructions" className="text-base font-medium">
                Specific Review Instructions (Optional)
              </Label>
              <Textarea
                id="review-instructions"
                placeholder="Enter any specific areas you'd like us to focus on during the review (e.g., 'Check the indemnity clause', 'Review termination conditions', 'Analyze payment terms')..."
                value={reviewInstructions}
                onChange={(e) => setReviewInstructions(e.target.value)}
                rows={4}
                className="resize-none"
              />
              <div className="text-xs text-gray-500">
                Leave blank for a comprehensive general review of the contract.
              </div>
            </div>

            {/* AI Provider Selection */}
            <div className="space-y-4">
              <Label className="text-base font-medium">AI Review Provider</Label>
              <Select value={selectedAIProvider} onValueChange={(value: AIProvider) => setSelectedAIProvider(value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="xai">Grok (xAI) - Recommended</SelectItem>
                  <SelectItem value="openai">ChatGPT (OpenAI)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Information Note */}
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Review Information</AlertTitle>
              <AlertDescription className="text-sm">
                The AI will analyze your contract using your company's profile data from Buybill 
                (insurance coverage, certifications, location) to provide context-specific recommendations. 
                The review will be conducted under {user?.companyId && (
                  <span className="font-medium">UK law</span>
                )} unless the contract specifies otherwise.
              </AlertDescription>
            </Alert>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setIsReviewUploadOpen(false);
                setReviewFile(null);
                setReviewInstructions("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!reviewFile) {
                  toast({
                    title: "No file selected",
                    description: "Please upload a contract file to review.",
                    variant: "destructive",
                  });
                  return;
                }
                reviewUploadMutation.mutate({ file: reviewFile, instructions: reviewInstructions });
              }}
              disabled={!reviewFile || reviewUploadMutation.isPending}
            >
              {reviewUploadMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <FileScan className="mr-2 h-4 w-4" />
                  Examine Contract
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}