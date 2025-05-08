import React, { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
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
import { AlertCircle, Plus, Pencil, Trash2 } from "lucide-react";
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

// Import the form schema from shared/schema
import { carbonEmissionsFormSchema } from "@shared/schema";

type CarbonEmissionsFormValues = z.infer<typeof carbonEmissionsFormSchema>;

// Month names for display
const monthNames = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

export default function CarbonEmissionsPanel() {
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
    <div className="bg-white rounded-lg border border-neutral-200 shadow-sm">
      <div className="p-6">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h3 className="text-lg font-semibold">Carbon Emissions Tracking</h3>
            <p className="text-neutral-500">
              Monitor and manage your organization's carbon footprint
            </p>
          </div>
          <div className="flex gap-4 items-center">
            <Select
              value={selectedYear.toString()}
              onValueChange={(value) => setSelectedYear(parseInt(value))}
            >
              <SelectTrigger className="w-24">
                <SelectValue placeholder="Select year" />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: 11 }, (_, i) => 2020 + i).map((year) => (
                  <SelectItem key={year} value={year.toString()}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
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
                            Add any additional notes or context
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <DialogFooter>
                      <Button 
                        type="submit" 
                        disabled={addEmissionMutation.isPending}
                        className="w-full"
                      >
                        {addEmissionMutation.isPending ? "Saving..." : "Save Data"}
                      </Button>
                    </DialogFooter>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>
          </div>
        </div>
        
        {/* Edit Dialog */}
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="sm:max-w-[600px]">
            <DialogHeader>
              <DialogTitle>Edit Carbon Emissions Data</DialogTitle>
              <DialogDescription>
                Update your carbon emissions data for {selectedEntry && `${monthNames[selectedEntry.month - 1]} ${selectedEntry.year}`}.
              </DialogDescription>
            </DialogHeader>
            <Form {...editForm}>
              <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="space-y-4">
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
                  <Button 
                    type="submit" 
                    disabled={updateEmissionMutation.isPending}
                    className="w-full"
                  >
                    {updateEmissionMutation.isPending ? "Updating..." : "Update Data"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
        
        {/* Main Content */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="mb-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="data-entries">Data Entries</TabsTrigger>
            <TabsTrigger value="emission-sources">Emission Sources</TabsTrigger>
          </TabsList>
          
          {/* Overview Tab */}
          <TabsContent value="overview" className="mt-0">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <div className="bg-white rounded-lg border p-4 text-center">
                <h4 className="text-sm text-neutral-500 mb-1">Total Emissions</h4>
                <p className="text-2xl font-semibold">
                  {isLoadingSummary ? "..." : (
                    `${summaryData?.totalEmissions?.toFixed(2) || '0.00'} tonnes`
                  )}
                </p>
                <p className="text-xs text-neutral-500 mt-1">CO<sub>2</sub>e</p>
                <p className="text-xs text-neutral-500 mt-1">For {selectedYear}</p>
              </div>
              
              <div className="bg-white rounded-lg border p-4 text-center">
                <h4 className="text-sm text-neutral-500 mb-1">Scope 1 Emissions</h4>
                <p className="text-2xl font-semibold">
                  {isLoadingSummary ? "..." : (
                    `${summaryData?.totalScope1?.toFixed(2) || '0.00'} tonnes`
                  )}
                </p>
                <p className="text-xs text-neutral-500 mt-1">CO<sub>2</sub>e</p>
                <p className="text-xs text-neutral-500 mt-1">Direct emissions</p>
              </div>
              
              <div className="bg-white rounded-lg border p-4 text-center">
                <h4 className="text-sm text-neutral-500 mb-1">Scope 2 Emissions</h4>
                <p className="text-2xl font-semibold">
                  {isLoadingSummary ? "..." : (
                    `${summaryData?.totalScope2?.toFixed(2) || '0.00'} tonnes`
                  )}
                </p>
                <p className="text-xs text-neutral-500 mt-1">CO<sub>2</sub>e</p>
                <p className="text-xs text-neutral-500 mt-1">Indirect emissions from electricity</p>
              </div>
              
              <div className="bg-white rounded-lg border p-4 text-center">
                <h4 className="text-sm text-neutral-500 mb-1">Monthly Average</h4>
                <p className="text-2xl font-semibold">
                  {isLoadingSummary ? "..." : (
                    `${((summaryData?.totalEmissions || 0) / 12).toFixed(2)} tonnes`
                  )}
                </p>
                <p className="text-xs text-neutral-500 mt-1">CO<sub>2</sub>e</p>
                <p className="text-xs text-neutral-500 mt-1">Average per month</p>
              </div>
            </div>
            
            {/* Monthly Emissions Chart */}
            <div className="bg-white rounded-lg border p-4 mb-4">
              <h4 className="text-md font-medium mb-3">Monthly Emissions Trend</h4>
              <p className="text-neutral-500 text-sm mb-4">Carbon emissions by month for {selectedYear}</p>
              <div style={{ height: "300px" }}>
                {isLoadingSummary ? (
                  <div className="h-full flex items-center justify-center">Loading chart data...</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={prepareChartData()}
                      margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis label={{ value: 'tonnes CO₂e', angle: -90, position: 'insideLeft' }} />
                      <Tooltip />
                      <Legend />
                      <Line 
                        type="monotone" 
                        dataKey="total" 
                        name="Total Emissions"
                        stroke="#8884d8" 
                        activeDot={{ r: 8 }} 
                      />
                      <Line 
                        type="monotone" 
                        dataKey="scope1" 
                        name="Scope 1"
                        stroke="#82ca9d" 
                      />
                      <Line 
                        type="monotone" 
                        dataKey="scope2" 
                        name="Scope 2"
                        stroke="#ffc658" 
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </TabsContent>
          
          {/* Data Entries Tab */}
          <TabsContent value="data-entries" className="mt-0">
            {isLoadingEmissions ? (
              <div className="text-center py-8">Loading data entries...</div>
            ) : emissionsData?.length === 0 ? (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>No Data Found</AlertTitle>
                <AlertDescription>
                  You haven't added any carbon emissions data yet. Click "Add Emissions Data" to get started.
                </AlertDescription>
              </Alert>
            ) : (
              <div className="border rounded-md overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Scope 1</TableHead>
                      <TableHead>Scope 2</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {emissionsData
                      .filter((entry: any) => entry.year === selectedYear)
                      .sort((a: any, b: any) => {
                        // Sort by year and month (descending)
                        return b.year !== a.year 
                          ? b.year - a.year 
                          : b.month - a.month;
                      })
                      .map((entry: any) => (
                        <TableRow key={entry.id}>
                          <TableCell>
                            {monthNames[entry.month - 1]} {entry.year}
                          </TableCell>
                          <TableCell>{Number(entry.scope1Emissions).toFixed(2)} tonnes</TableCell>
                          <TableCell>{Number(entry.scope2Emissions).toFixed(2)} tonnes</TableCell>
                          <TableCell>{Number(entry.totalEmissions).toFixed(2)} tonnes</TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button 
                                variant="ghost" 
                                size="icon"
                                onClick={() => handleEditClick(entry)}
                              >
                                <Pencil size={16} />
                              </Button>
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button variant="ghost" size="icon">
                                    <Trash2 size={16} className="text-red-500" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      This will permanently delete the carbon emissions data for {monthNames[entry.month - 1]} {entry.year}.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => handleDeleteConfirm(entry.id)}
                                      className="bg-red-500 hover:bg-red-600"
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
              </div>
            )}
          </TabsContent>
          
          {/* Emission Sources Tab */}
          <TabsContent value="emission-sources" className="mt-0">
            <div className="bg-white rounded-lg border p-4">
              <h4 className="text-md font-medium mb-3">Emission Sources for {selectedYear}</h4>
              <p className="text-neutral-500 text-sm mb-4">
                Breakdown of carbon emissions by source
              </p>
              <div style={{ height: "300px" }}>
                {isLoadingEmissions ? (
                  <div className="h-full flex items-center justify-center">Loading chart data...</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={prepareSourcesChartData()}
                      margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis label={{ value: 'consumption units', angle: -90, position: 'insideLeft' }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="value" name="Consumption" fill="#82ca9d" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}