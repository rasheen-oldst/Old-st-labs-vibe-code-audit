import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Plus, Filter, ArrowUpDown, Download } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Risk } from "@shared/schema";
import { Loader2 } from "lucide-react";
import AddRiskModal from "@/components/modals/add-risk-modal";
import EditRiskModal from "@/components/modals/edit-risk-modal";

const RiskRegisterPage = () => {
  const { toast } = useToast();
  const [selectedTab, setSelectedTab] = useState<string>("all");
  const [sortColumn, setSortColumn] = useState<string>("riskScore");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [showAddRiskModal, setShowAddRiskModal] = useState<boolean>(false);
  const [selectedRisk, setSelectedRisk] = useState<Risk | null>(null);

  // Fetch all risks
  const {
    data: risks,
    isLoading,
    error,
    refetch
  } = useQuery<Risk[]>({
    queryKey: ["/api/risks"],
    refetchOnWindowFocus: true,
    refetchInterval: 5000, // Refetch every 5 seconds
  });

  // Function to handle sorting
  const handleSort = (column: string) => {
    if (sortColumn === column) {
      // Toggle sort direction
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      // Set new sort column and default to descending
      setSortColumn(column);
      setSortDirection("desc");
    }
  };

  // Sort and filter risks
  const getSortedAndFilteredRisks = () => {
    if (!risks) return [];

    // Filter by selected tab
    let filteredRisks = [...risks];
    if (selectedTab !== "all") {
      filteredRisks = filteredRisks.filter(
        (risk) => risk.category === selectedTab
      );
    }

    // Sort by selected column
    return filteredRisks.sort((a, b) => {
      // Special handling for riskId to use formattedId when available
      if (sortColumn === "riskId") {
        const aId = a.formattedId || a.riskId.substring(0, 8);
        const bId = b.formattedId || b.riskId.substring(0, 8);
        return sortDirection === "asc"
          ? aId.localeCompare(bId)
          : bId.localeCompare(aId);
      }
      
      // Special handling for risk score
      if (sortColumn === "riskScore") {
        const aScore = a.riskScore || 0;
        const bScore = b.riskScore || 0;
        return sortDirection === "asc" ? aScore - bScore : bScore - aScore;
      }

      const aValue = a[sortColumn as keyof Risk];
      const bValue = b[sortColumn as keyof Risk];
      
      if (typeof aValue === "string" && typeof bValue === "string") {
        return sortDirection === "asc"
          ? aValue.localeCompare(bValue)
          : bValue.localeCompare(aValue);
      }

      return 0;
    });
  };

  // Delete risk mutation
  const deleteMutation = useMutation({
    mutationFn: async (riskId: string) => {
      const response = await fetch(`/api/risks/${riskId}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error("Failed to delete risk");
      }
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Risk deleted",
        description: "The risk has been successfully deleted.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/risks"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: `Failed to delete risk: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  // Handle risk deletion
  const handleDeleteRisk = (risk: Risk) => {
    if (window.confirm(`Are you sure you want to delete this risk: ${risk.title}?`)) {
      deleteMutation.mutate(risk.riskId);
    }
  };

  // Export risks to CSV
  const exportToCSV = () => {
    if (!risks || risks.length === 0) return;

    const filteredRisks = getSortedAndFilteredRisks();
    const headers = [
      "Risk ID",
      "Title",
      "Description",
      "Category",
      "Impact",
      "Likelihood",
      "Risk Score",
      "Current Controls",
      "Action Plan", 
      "Owner",
      "Status",
      "Review Date",
    ];

    const csvContent = [
      headers.join(","),
      ...filteredRisks.map((risk) => [
        risk.formattedId || risk.riskId.substring(0, 8),
        `"${risk.title.replace(/"/g, '""')}"`,
        `"${risk.description?.replace(/"/g, '""') || ""}"`,
        risk.category,
        risk.impact,
        risk.likelihood,
        risk.riskScore,
        `"${risk.currentControls?.replace(/"/g, '""') || ""}"`,
        `"${risk.actionPlan?.replace(/"/g, '""') || ""}"`,
        `"${risk.owner?.replace(/"/g, '""') || ""}"`,
        risk.status,
        risk.reviewDate ? new Date(risk.reviewDate).toLocaleDateString() : "",
      ].join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `risk-register-${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Calculate risk levels for badge colors
  const getRiskLevel = (score: number | undefined): "low" | "medium" | "high" | "critical" => {
    if (!score) return "low";
    if (score <= 4) return "low";
    if (score <= 8) return "medium";
    if (score <= 12) return "high";
    return "critical";
  };

  // Get badge variant based on risk level
  const getBadgeVariant = (level: "low" | "medium" | "high" | "critical") => {
    switch (level) {
      case "low":
        return "outline";
      case "medium":
        return "secondary";
      case "high":
        return "default";
      case "critical":
        return "destructive";
      default:
        return "outline";
    }
  };

  return (
    <div className="container py-8 mx-auto">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">Risk Register</h1>
          <p className="text-muted-foreground">
            Manage and track operational and environmental risks
          </p>
        </div>
        <div className="flex space-x-2">
          <Button
            onClick={exportToCSV}
            variant="outline"
            disabled={!risks || risks.length === 0}
          >
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
          <Button onClick={() => setShowAddRiskModal(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Add Risk
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle>Risk Management</CardTitle>
          <CardDescription>
            Combined ISO 9001 & ISO 14001 risk register for quality and environmental risks
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs
            defaultValue="all"
            value={selectedTab}
            onValueChange={setSelectedTab}
            className="mb-6"
          >
            <TabsList>
              <TabsTrigger value="all">All Risks</TabsTrigger>
              <TabsTrigger value="quality">Quality Risks</TabsTrigger>
              <TabsTrigger value="environmental">Environmental Risks</TabsTrigger>
            </TabsList>
          </Tabs>

          {isLoading ? (
            <div className="flex justify-center items-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : error ? (
            <div className="text-center py-12 text-destructive">
              Error loading risks: {(error as Error).message}
            </div>
          ) : risks && risks.length > 0 ? (
            <div className="rounded-md border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead
                      className="cursor-pointer"
                      onClick={() => handleSort("riskId")}
                    >
                      ID
                      {sortColumn === "riskId" && (
                        <ArrowUpDown className="ml-1 h-4 w-4 inline" />
                      )}
                    </TableHead>
                    <TableHead
                      className="cursor-pointer"
                      onClick={() => handleSort("title")}
                    >
                      Title
                      {sortColumn === "title" && (
                        <ArrowUpDown className="ml-1 h-4 w-4 inline" />
                      )}
                    </TableHead>
                    <TableHead
                      className="cursor-pointer"
                      onClick={() => handleSort("category")}
                    >
                      Category
                      {sortColumn === "category" && (
                        <ArrowUpDown className="ml-1 h-4 w-4 inline" />
                      )}
                    </TableHead>
                    <TableHead
                      className="cursor-pointer"
                      onClick={() => handleSort("impact")}
                    >
                      Impact
                      {sortColumn === "impact" && (
                        <ArrowUpDown className="ml-1 h-4 w-4 inline" />
                      )}
                    </TableHead>
                    <TableHead
                      className="cursor-pointer"
                      onClick={() => handleSort("likelihood")}
                    >
                      Likelihood
                      {sortColumn === "likelihood" && (
                        <ArrowUpDown className="ml-1 h-4 w-4 inline" />
                      )}
                    </TableHead>
                    <TableHead
                      className="cursor-pointer"
                      onClick={() => handleSort("riskScore")}
                    >
                      Risk Score
                      {sortColumn === "riskScore" && (
                        <ArrowUpDown className="ml-1 h-4 w-4 inline" />
                      )}
                    </TableHead>
                    <TableHead
                      className="cursor-pointer"
                      onClick={() => handleSort("status")}
                    >
                      Status
                      {sortColumn === "status" && (
                        <ArrowUpDown className="ml-1 h-4 w-4 inline" />
                      )}
                    </TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {getSortedAndFilteredRisks().map((risk) => {
                    const riskLevel = getRiskLevel(risk.riskScore);
                    return (
                      <TableRow key={risk.riskId}>
                        <TableCell className="font-mono">{risk.formattedId || risk.riskId.substring(0, 8)}</TableCell>
                        <TableCell className="font-medium">{risk.title}</TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {risk.category === "quality" ? "Quality" : "Environmental"}
                          </Badge>
                        </TableCell>
                        <TableCell>{risk.impact}</TableCell>
                        <TableCell>{risk.likelihood}</TableCell>
                        <TableCell>
                          <Badge variant={getBadgeVariant(riskLevel)}>
                            {risk.riskScore}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              risk.status === "open"
                                ? "default"
                                : risk.status === "closed"
                                ? "secondary"
                                : risk.status === "mitigating"
                                ? "warning"
                                : "outline"
                            }
                          >
                            {risk.status === "open"
                              ? "Open"
                              : risk.status === "mitigating"
                              ? "Mitigating"
                              : risk.status === "closed"
                              ? "Closed"
                              : "Accepted"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex space-x-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedRisk(risk)}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive"
                              onClick={() => handleDeleteRisk(risk)}
                            >
                              Delete
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground border rounded-md">
              <p className="mb-4">No risks found in this category.</p>
              <Button onClick={() => setShowAddRiskModal(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add your first risk
              </Button>
            </div>
          )}
        </CardContent>
        <CardFooter className="flex justify-between border-t p-4">
          <div className="text-sm text-muted-foreground">
            {risks && (
              <>
                Showing {getSortedAndFilteredRisks().length} of {risks.length} risks
              </>
            )}
          </div>
        </CardFooter>
      </Card>

      {/* Modals */}
      <AddRiskModal
        open={showAddRiskModal}
        onClose={() => setShowAddRiskModal(false)}
      />
      {selectedRisk && (
        <EditRiskModal
          open={!!selectedRisk}
          onClose={() => setSelectedRisk(null)}
          risk={selectedRisk}
        />
      )}
    </div>
  );
};

export default RiskRegisterPage;