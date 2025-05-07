import React, { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader,
  CardTitle 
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import MainLayout from "@/components/layout/main-layout";
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer, 
  BarChart, 
  Bar 
} from "recharts";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertCircle, Pencil, Plus, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

// Schema for carbon emissions data input
const carbonEmissionsFormSchema = z.object({
  year: z.coerce.number().int().min(2020).max(2030),
  month: z.coerce.number().int().min(1).max(12),
  vehicleFuelDiesel: z.coerce.number().min(0).optional(),
  vehicleFuelPetrol: z.coerce.number().min(0).optional(),
  naturalGas: z.coerce.number().min(0).optional(),
  lpgConsumption: z.coerce.number().min(0).optional(),
  refrigerantLeakage: z.coerce.number().min(0).optional(),
  electricityConsumption: z.coerce.number().min(0).optional(),
  notes: z.string().optional(),
});

type CarbonEmissionsFormValues = z.infer<typeof carbonEmissionsFormSchema>;

// Month names for display
const monthNames = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

export default function CarbonEmissionsPage() {
  const { toast } = useToast();
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<any>(null);
  
  // Tab state
  const [activeTab, setActiveTab] = useState("overview");
  
  // Get all carbon emissions entries
  const { data: emissionsData, isLoading: isLoadingEmissions } = useQuery({
    queryKey: ['/api/carbon-emissions'],
    queryFn: async () => {
      const response = await fetch('/api/carbon-emissions');
      if (!response.ok) {
        throw new Error('Failed to fetch carbon emissions data');
      }
      return response.json();
    },
  });
  
  // Get summary data for charts
  const { data: summaryData, isLoading: isLoadingSummary } = useQuery({
    queryKey: ['/api/carbon-emissions/summary', selectedYear],
    queryFn: async () => {
      const response = await fetch(`/api/carbon-emissions/summary?year=${selectedYear}`);
      if (!response.ok) {
        throw new Error('Failed to fetch carbon emissions summary');
      }
      return response.json();
    },
  });
  
  // Create form for adding new entries
  const form = useForm<CarbonEmissionsFormValues>({
    resolver: zodResolver(carbonEmissionsFormSchema),
    defaultValues: {
      year: new Date().getFullYear(),
      month: new Date().getMonth() + 1,
      vehicleFuelDiesel: 0,
      vehicleFuelPetrol: 0,
      naturalGas: 0,
      lpgConsumption: 0,
      refrigerantLeakage: 0,
      electricityConsumption: 0,
      notes: '',
    },
  });
  
  // Create form for editing entries
  const editForm = useForm<CarbonEmissionsFormValues>({
    resolver: zodResolver(carbonEmissionsFormSchema),
    defaultValues: {
      year: new Date().getFullYear(),
      month: new Date().getMonth() + 1,
      vehicleFuelDiesel: 0,
      vehicleFuelPetrol: 0,
      naturalGas: 0,
      lpgConsumption: 0,
      refrigerantLeakage: 0,
      electricityConsumption: 0,
      notes: '',
    },
  });
  
  // Add new carbon emissions entry
  const addEmissionMutation = useMutation({
    mutationFn: async (data: CarbonEmissionsFormValues) => {
      const res = await apiRequest('POST', '/api/carbon-emissions', data);
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Carbon emissions data has been added successfully.",
      });
      setIsAddDialogOpen(false);
      form.reset();
      queryClient.invalidateQueries({ queryKey: ['/api/carbon-emissions'] });
      queryClient.invalidateQueries({ queryKey: ['/api/carbon-emissions/summary'] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: `Failed to add carbon emissions data: ${error.message}`,
        variant: "destructive",
      });
    },
  });
  
  // Update existing carbon emissions entry
  const updateEmissionMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number, data: CarbonEmissionsFormValues }) => {
      const res = await apiRequest('PUT', `/api/carbon-emissions/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Carbon emissions data has been updated successfully.",
      });
      setIsEditDialogOpen(false);
      setSelectedEntry(null);
      queryClient.invalidateQueries({ queryKey: ['/api/carbon-emissions'] });
      queryClient.invalidateQueries({ queryKey: ['/api/carbon-emissions/summary'] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: `Failed to update carbon emissions data: ${error.message}`,
        variant: "destructive",
      });
    },
  });
  
  // Delete carbon emissions entry
  const deleteEmissionMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest('DELETE', `/api/carbon-emissions/${id}`);
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Carbon emissions entry has been deleted successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/carbon-emissions'] });
      queryClient.invalidateQueries({ queryKey: ['/api/carbon-emissions/summary'] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: `Failed to delete carbon emissions entry: ${error.message}`,
        variant: "destructive",
      });
    },
  });
  
  // Handle add form submission
  const onSubmit = (data: CarbonEmissionsFormValues) => {
    addEmissionMutation.mutate(data);
  };
  
  // Handle edit form submission
  const onEditSubmit = (data: CarbonEmissionsFormValues) => {
    if (selectedEntry) {
      updateEmissionMutation.mutate({ id: selectedEntry.id, data });
    }
  };
  
  // Open edit dialog and populate form with entry data
  const handleEditClick = (entry: any) => {
    setSelectedEntry(entry);
    editForm.reset({
      year: entry.year,
      month: entry.month,
      vehicleFuelDiesel: entry.vehicleFuelDiesel || 0,
      vehicleFuelPetrol: entry.vehicleFuelPetrol || 0,
      naturalGas: entry.naturalGas || 0,
      lpgConsumption: entry.lpgConsumption || 0,
      refrigerantLeakage: entry.refrigerantLeakage || 0,
      electricityConsumption: entry.electricityConsumption || 0,
      notes: entry.notes || '',
    });
    setIsEditDialogOpen(true);
  };
  
  // Handle delete confirmation
  const handleDeleteConfirm = (id: number) => {
    deleteEmissionMutation.mutate(id);
  };
  
  // Prepare chart data
  const prepareChartData = () => {
    if (!summaryData || !summaryData.monthlyData) return [];
    
    return summaryData.monthlyData.map((item: any) => ({
      month: monthNames[item.month - 1],
      scope1: Number(item.scope1.toFixed(2)),
      scope2: Number(item.scope2.toFixed(2)),
      scope3: Number(item.scope3.toFixed(2)),
      total: Number(item.total.toFixed(2))
    }));
  };
  
  // Prepare emission sources chart data
  const prepareSourcesChartData = () => {
    if (!emissionsData) return [];
    
    // Filter to current year
    const yearData = emissionsData.filter((entry: any) => entry.year === selectedYear);
    
    // Sum up all sources
    const sources = {
      vehicleFuelDiesel: 0,
      vehicleFuelPetrol: 0,
      naturalGas: 0,
      lpgConsumption: 0,
      refrigerantLeakage: 0,
      electricityConsumption: 0,
    };
    
    yearData.forEach((entry: any) => {
      sources.vehicleFuelDiesel += Number(entry.vehicleFuelDiesel || 0);
      sources.vehicleFuelPetrol += Number(entry.vehicleFuelPetrol || 0);
      sources.naturalGas += Number(entry.naturalGas || 0);
      sources.lpgConsumption += Number(entry.lpgConsumption || 0);
      sources.refrigerantLeakage += Number(entry.refrigerantLeakage || 0);
      sources.electricityConsumption += Number(entry.electricityConsumption || 0);
    });
    
    return [
      { name: 'Diesel', value: sources.vehicleFuelDiesel },
      { name: 'Petrol', value: sources.vehicleFuelPetrol },
      { name: 'Natural Gas', value: sources.naturalGas },
      { name: 'LPG', value: sources.lpgConsumption },
      { name: 'Refrigerants', value: sources.refrigerantLeakage },
      { name: 'Electricity', value: sources.electricityConsumption },
    ];
  };
  
  return (
    <MainLayout>
      <div className="container mx-auto py-6">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold">Carbon Emissions Tracking</h1>
            <p className="text-gray-500 dark:text-gray-400">
              Monitor and manage your organization's carbon footprint
            </p>
          </div>
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button className="flex items-center gap-2">
                <Plus size={16} />
                Add Emissions Data
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[600px]">
              <DialogHeader>
                <DialogTitle>Add Carbon Emissions Data</DialogTitle>
                <DialogDescription>
                  Enter your monthly carbon emissions data. This will help track your organization's environmental impact.
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="year"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Year</FormLabel>
                          <Select
                            onValueChange={(value) => field.onChange(parseInt(value))}
                            defaultValue={field.value.toString()}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select year" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {Array.from({ length: 11 }, (_, i) => 2020 + i).map((year) => (
                                <SelectItem key={year} value={year.toString()}>
                                  {year}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="month"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Month</FormLabel>
                          <Select
                            onValueChange={(value) => field.onChange(parseInt(value))}
                            defaultValue={field.value.toString()}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select month" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {monthNames.map((month, index) => (
                                <SelectItem key={month} value={(index + 1).toString()}>
                                  {month}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="vehicleFuelDiesel"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Diesel Fuel (liters)</FormLabel>
                          <FormControl>
                            <Input type="number" min="0" step="0.01" {...field} />
                          </FormControl>
                          <FormDescription>
                            Total diesel fuel consumption in liters
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="vehicleFuelPetrol"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Petrol Fuel (liters)</FormLabel>
                          <FormControl>
                            <Input type="number" min="0" step="0.01" {...field} />
                          </FormControl>
                          <FormDescription>
                            Total petrol fuel consumption in liters
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="naturalGas"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Natural Gas (kWh)</FormLabel>
                          <FormControl>
                            <Input type="number" min="0" step="0.01" {...field} />
                          </FormControl>
                          <FormDescription>
                            Natural gas consumption in kWh
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="electricityConsumption"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Electricity (kWh)</FormLabel>
                          <FormControl>
                            <Input type="number" min="0" step="0.01" {...field} />
                          </FormControl>
                          <FormDescription>
                            Electricity consumption in kWh
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="lpgConsumption"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>LPG (kg)</FormLabel>
                          <FormControl>
                            <Input type="number" min="0" step="0.01" {...field} />
                          </FormControl>
                          <FormDescription>
                            LPG consumption in kg
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="refrigerantLeakage"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Refrigerant Leakage (kg)</FormLabel>
                          <FormControl>
                            <Input type="number" min="0" step="0.01" {...field} />
                          </FormControl>
                          <FormDescription>
                            Refrigerant leakage in kg
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <FormField
                    control={form.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notes</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormDescription>
                          Additional notes about this entry
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <DialogFooter>
                    <Button type="submit" disabled={addEmissionMutation.isPending}>
                      {addEmissionMutation.isPending ? "Saving..." : "Save Entry"}
                    </Button>
                  </DialogFooter>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>
        
        {/* Year selector for charts */}
        <div className="flex justify-end mb-4">
          <Select
            value={selectedYear.toString()}
            onValueChange={(value) => setSelectedYear(parseInt(value))}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Select Year" />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 11 }, (_, i) => 2020 + i).map((year) => (
                <SelectItem key={year} value={year.toString()}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        
        {/* Tabs for different views */}
        <Tabs defaultValue="overview" value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="data">Data Entries</TabsTrigger>
            <TabsTrigger value="sources">Emission Sources</TabsTrigger>
          </TabsList>
          
          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-4">
            {isLoadingSummary ? (
              <div className="flex justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
              </div>
            ) : summaryData ? (
              <>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium">Total Emissions</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">
                        {summaryData.totalEmissions.toFixed(2)} <span className="text-sm font-normal">tonnes CO₂e</span>
                      </div>
                      <p className="text-xs text-muted-foreground">For {selectedYear}</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium">Scope 1 Emissions</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">
                        {summaryData.totalScope1.toFixed(2)} <span className="text-sm font-normal">tonnes CO₂e</span>
                      </div>
                      <p className="text-xs text-muted-foreground">Direct emissions</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium">Scope 2 Emissions</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">
                        {summaryData.totalScope2.toFixed(2)} <span className="text-sm font-normal">tonnes CO₂e</span>
                      </div>
                      <p className="text-xs text-muted-foreground">Indirect emissions from electricity</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium">Monthly Average</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">
                        {(summaryData.totalEmissions / 
                          (summaryData.monthlyData.filter((m: any) => m.total > 0).length || 1)).toFixed(2)} 
                        <span className="text-sm font-normal">tonnes CO₂e</span>
                      </div>
                      <p className="text-xs text-muted-foreground">Average per month</p>
                    </CardContent>
                  </Card>
                </div>
                
                <Card>
                  <CardHeader>
                    <CardTitle>Monthly Emissions Trend</CardTitle>
                    <CardDescription>
                      Carbon emissions by month for {selectedYear}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={prepareChartData()} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="month" />
                          <YAxis label={{ value: 'tonnes CO₂e', angle: -90, position: 'insideLeft' }} />
                          <Tooltip formatter={(value) => [`${value} tonnes CO₂e`, ""]} />
                          <Legend />
                          <Line type="monotone" dataKey="scope1" name="Scope 1" stroke="#8884d8" activeDot={{ r: 8 }} />
                          <Line type="monotone" dataKey="scope2" name="Scope 2" stroke="#82ca9d" />
                          <Line type="monotone" dataKey="total" name="Total" stroke="#ff7300" strokeWidth={2} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>
                
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>What these figures mean</AlertTitle>
                  <AlertDescription>
                    Scope 1 emissions are direct emissions from owned or controlled sources. 
                    Scope 2 emissions are indirect emissions from purchased electricity, steam, heating, and cooling.
                    Regular tracking will help identify reduction opportunities and measure progress toward sustainability goals.
                  </AlertDescription>
                </Alert>
              </>
            ) : (
              <Card>
                <CardContent className="pt-6">
                  <div className="flex flex-col items-center justify-center text-center p-6">
                    <AlertCircle className="h-10 w-10 text-muted-foreground mb-4" />
                    <h3 className="font-medium text-lg mb-2">No Emissions Data Yet</h3>
                    <p className="text-muted-foreground mb-4">
                      Start adding your monthly carbon emissions data to track your environmental impact.
                    </p>
                    <Button onClick={() => setIsAddDialogOpen(true)}>
                      Add Your First Entry
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>
          
          {/* Data Entries Tab */}
          <TabsContent value="data">
            <Card>
              <CardHeader>
                <CardTitle>Emissions Data Entries</CardTitle>
                <CardDescription>
                  All recorded carbon emissions data entries
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoadingEmissions ? (
                  <div className="flex justify-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
                  </div>
                ) : emissionsData && emissionsData.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Period</TableHead>
                        <TableHead>Scope 1 (tonnes)</TableHead>
                        <TableHead>Scope 2 (tonnes)</TableHead>
                        <TableHead>Total (tonnes)</TableHead>
                        <TableHead>Notes</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {emissionsData.map((entry: any) => (
                        <TableRow key={entry.id}>
                          <TableCell className="font-medium">
                            {monthNames[entry.month - 1]} {entry.year}
                          </TableCell>
                          <TableCell>{Number(entry.scope1Emissions).toFixed(2)}</TableCell>
                          <TableCell>{Number(entry.scope2Emissions).toFixed(2)}</TableCell>
                          <TableCell>{Number(entry.totalEmissions).toFixed(2)}</TableCell>
                          <TableCell>{entry.notes || "-"}</TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleEditClick(entry)}
                              >
                                <Pencil size={16} />
                              </Button>
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button variant="outline" size="sm" className="text-destructive">
                                    <Trash2 size={16} />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Confirm Deletion</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Are you sure you want to delete the emissions data for {monthNames[entry.month - 1]} {entry.year}?
                                      This action cannot be undone.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => handleDeleteConfirm(entry.id)}
                                      className="bg-destructive text-destructive-foreground"
                                    >
                                      Delete
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="flex flex-col items-center justify-center text-center p-6">
                    <AlertCircle className="h-10 w-10 text-muted-foreground mb-4" />
                    <h3 className="font-medium text-lg mb-2">No Emissions Data Yet</h3>
                    <p className="text-muted-foreground mb-4">
                      Start adding your monthly carbon emissions data to track your environmental impact.
                    </p>
                    <Button onClick={() => setIsAddDialogOpen(true)}>
                      Add Your First Entry
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
          
          {/* Emission Sources Tab */}
          <TabsContent value="sources">
            <Card>
              <CardHeader>
                <CardTitle>Emission Sources Breakdown</CardTitle>
                <CardDescription>
                  Analysis of emission sources for {selectedYear}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoadingEmissions ? (
                  <div className="flex justify-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
                  </div>
                ) : emissionsData && emissionsData.length > 0 ? (
                  <div className="h-[400px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={prepareSourcesChartData()} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" />
                        <YAxis label={{ value: 'Consumption Units', angle: -90, position: 'insideLeft' }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="value" name="Consumption" fill="#8884d8" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center text-center p-6">
                    <AlertCircle className="h-10 w-10 text-muted-foreground mb-4" />
                    <h3 className="font-medium text-lg mb-2">No Emissions Data Yet</h3>
                    <p className="text-muted-foreground mb-4">
                      Start adding your monthly carbon emissions data to see your emission sources breakdown.
                    </p>
                    <Button onClick={() => setIsAddDialogOpen(true)}>
                      Add Your First Entry
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
      
      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Edit Carbon Emissions Data</DialogTitle>
            <DialogDescription>
              Update your carbon emissions data for this period.
            </DialogDescription>
          </DialogHeader>
          <Form {...editForm}>
            <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={editForm.control}
                  name="year"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Year</FormLabel>
                      <Select
                        onValueChange={(value) => field.onChange(parseInt(value))}
                        defaultValue={field.value.toString()}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select year" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {Array.from({ length: 11 }, (_, i) => 2020 + i).map((year) => (
                            <SelectItem key={year} value={year.toString()}>
                              {year}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="month"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Month</FormLabel>
                      <Select
                        onValueChange={(value) => field.onChange(parseInt(value))}
                        defaultValue={field.value.toString()}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select month" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {monthNames.map((month, index) => (
                            <SelectItem key={month} value={(index + 1).toString()}>
                              {month}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={editForm.control}
                  name="vehicleFuelDiesel"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Diesel Fuel (liters)</FormLabel>
                      <FormControl>
                        <Input type="number" min="0" step="0.01" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="vehicleFuelPetrol"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Petrol Fuel (liters)</FormLabel>
                      <FormControl>
                        <Input type="number" min="0" step="0.01" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={editForm.control}
                  name="naturalGas"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Natural Gas (kWh)</FormLabel>
                      <FormControl>
                        <Input type="number" min="0" step="0.01" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="electricityConsumption"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Electricity (kWh)</FormLabel>
                      <FormControl>
                        <Input type="number" min="0" step="0.01" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={editForm.control}
                  name="lpgConsumption"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>LPG (kg)</FormLabel>
                      <FormControl>
                        <Input type="number" min="0" step="0.01" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="refrigerantLeakage"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Refrigerant Leakage (kg)</FormLabel>
                      <FormControl>
                        <Input type="number" min="0" step="0.01" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
              <FormField
                control={editForm.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <DialogFooter>
                <Button type="submit" disabled={updateEmissionMutation.isPending}>
                  {updateEmissionMutation.isPending ? "Updating..." : "Update Entry"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}