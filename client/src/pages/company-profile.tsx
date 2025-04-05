import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { z } from "zod";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { insertCompanySchema, Company, directorSchema, type Director } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { 
  Loader2, Building2, Globe, Phone, MapPin, Upload, Linkedin, 
  Facebook, Instagram, ChevronDown, ChevronUp, Plus, Trash2, Edit, Save, X, UserRound,
  FileText as FileCode, Users, HelpCircle
} from "lucide-react";
import { SiTiktok } from "react-icons/si";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

// Use directorSchema imported from @shared/schema

// Create a form schema
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

const companyFormSchema = insertCompanySchema.extend({
  directors: z.array(directorSchema).default([]),
  sicCodes: z.array(z.string()).default([]),
  logoFile: z
    .instanceof(File)
    .refine((file) => file.size <= MAX_FILE_SIZE, {
      message: `File size must be less than 5MB`,
    })
    .refine((file) => ACCEPTED_IMAGE_TYPES.includes(file.type), {
      message: "Only .jpg, .jpeg, .png and .webp files are accepted",
    })
    .optional()
    .nullable(),
}).partial();

type CompanyFormValues = z.infer<typeof companyFormSchema>;

export default function CompanyProfile() {
  const { user } = useAuth();
  const { toast } = useToast();
  
  // Fetch company details
  const companyQuery = `/api/companies/${user?.companyId}`;
  const { data: company, isLoading, refetch } = useQuery<Company>({
    queryKey: [companyQuery],
    enabled: !!user?.companyId,
    staleTime: 0, // Always treat data as stale to ensure fresh data
  });
  
  // Mutation to update company if uniqueId is missing
  const updateCompanyIdMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("PUT", `/api/companies/${user?.companyId}`, { name: company?.name });
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [companyQuery] });
      refetch();
      toast({
        title: "Company ID Updated",
        description: "Your company's unique identifier has been generated.",
      });
    },
    onError: (error: any) => {
      console.error("Failed to update company ID:", error);
    }
  });
  
  // Check if company has uniqueId, if not, generate one
  useEffect(() => {
    if (company && (!company.uniqueId || company.uniqueId.trim() === '') && !updateCompanyIdMutation.isPending) {
      updateCompanyIdMutation.mutate();
    }
  }, [company]);
  
  // Logo preview state
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  
  // SIC Codes state
  const [sicCode, setSicCode] = useState<string>("");
  
  // Directors state
  const [directorName, setDirectorName] = useState<string>("");
  const [directorEmail, setDirectorEmail] = useState<string>("");
  
  // Section expansion states
  const [expandCompanyInfo, setExpandCompanyInfo] = useState<boolean>(true);
  const [expandAddress, setExpandAddress] = useState<boolean>(true);
  const [expandDirectors, setExpandDirectors] = useState<boolean>(true);
  const [expandSicCodes, setExpandSicCodes] = useState<boolean>(true);
  
  // Set up form
  const form = useForm<CompanyFormValues>({
    resolver: zodResolver(companyFormSchema),
    defaultValues: {
      uniqueId: "",
      name: "",
      organizationType: null,
      description: "",
      industry: "",
      website: "",
      phone: "",
      address: "",
      city: "",
      state: "",
      zipCode: "",
      country: "",
      linkedin: "",
      facebook: "",
      instagram: "",
      tiktok: "",
      sicCodes: [],
      directors: [],
      logo: "",
      logoFile: null,
    },
  });
  
  // Watch organization type to conditionally render fields
  const organizationType = form.watch("organizationType");
  
  // We'll use setValue directly instead of field arrays
  
  // Update form values when company data is loaded
  useEffect(() => {
    if (company) {
      // Ensure directors is always an array
      const directors = Array.isArray(company.directors) ? company.directors : [];
      
      // Ensure sicCodes is always an array
      const sicCodes = Array.isArray(company.sicCodes) ? company.sicCodes : [];
      
      form.reset({
        uniqueId: company.uniqueId || "",
        name: company.name || "",
        organizationType: company.organizationType || "",
        description: company.description || "",
        industry: company.industry || "",
        website: company.website || "",
        phone: company.phone || "",
        address: company.address || "",
        city: company.city || "",
        state: company.state || "",
        zipCode: company.zipCode || "",
        country: company.country || "",
        // Social media fields
        linkedin: company.linkedin || "",
        facebook: company.facebook || "",
        instagram: company.instagram || "",
        tiktok: company.tiktok || "",
        // SIC codes for limited companies
        sicCodes: sicCodes,
        // Directors information
        directors: directors,
        logo: company.logo || "",
      });
      
      // Collapse form sections if data exists
      if (company.name || company.industry || company.description) {
        setExpandCompanyInfo(false);
      }
      
      if (company.address || company.city || company.state) {
        setExpandAddress(false);
      }
      
      if (company.directors && Array.isArray(company.directors) && company.directors.length > 0) {
        setExpandDirectors(false);
      }
    }
  }, [company, form]);
  
  // Update company mutation
  const updateCompany = useMutation({
    mutationFn: async (data: CompanyFormValues) => {
      // If a logo file is included, convert it to a data URL
      if (data.logoFile) {
        const reader = new FileReader();
        const logoDataUrl = await new Promise<string>((resolve) => {
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(data.logoFile);
        });
        data.logo = logoDataUrl;
      }
      
      // Remove the file object and uniqueId before sending to API
      const { logoFile, uniqueId, ...dataToSend } = data;
      
      const res = await apiRequest("PUT", `/api/companies/${user?.companyId}`, dataToSend);
      return await res.json();
    },
    onSuccess: (updatedData) => {
      // Invalidate the cache using the same query key format as the company query
      queryClient.invalidateQueries({ queryKey: [companyQuery] });
      
      // Explicitly refetch to ensure we have the latest data
      refetch();
      
      toast({
        title: "Company profile updated",
        description: "Your company information has been successfully updated.",
      });
    },
    onError: (error) => {
      toast({
        title: "Update failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Handle logo file change
  const handleLogoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    form.setValue("logoFile", file);
    
    // Create a preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setLogoPreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };
  
  // Function to add SIC code
  const addSicCode = () => {
    if (sicCode.trim()) {
      // Use setValue to directly update the array
      const currentSicCodes = form.getValues("sicCodes") || [];
      form.setValue("sicCodes", [...currentSicCodes, sicCode.trim()]);
      setSicCode("");
    }
  };
  
  // Function to remove SIC code
  const removeSicCode = (index: number) => {
    const currentSicCodes = form.getValues("sicCodes") || [];
    const newSicCodes = [...currentSicCodes];
    newSicCodes.splice(index, 1);
    form.setValue("sicCodes", newSicCodes);
  };
  
  // Function to add director
  const addDirector = () => {
    if (directorName.trim() && directorEmail.trim()) {
      // Use setValue to directly update the array
      const currentDirectors = form.getValues("directors") || [];
      form.setValue("directors", [
        ...currentDirectors, 
        { 
          name: directorName.trim(), 
          email: directorEmail.trim() 
        }
      ]);
      setDirectorName("");
      setDirectorEmail("");
    }
  };
  
  // Function to remove director
  const removeDirector = (index: number) => {
    const currentDirectors = form.getValues("directors") || [];
    const newDirectors = [...currentDirectors];
    newDirectors.splice(index, 1);
    form.setValue("directors", newDirectors);
  };
  
  // Form submission handler
  function onSubmit(data: CompanyFormValues) {
    updateCompany.mutate(data);
  }
  
  // Check if user has permission to edit
  const canEdit = user?.role === "administrator" || user?.role === "user";
  
  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-6 w-full max-w-md" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }
  
  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-neutral-800 mb-1">Company Profile</h2>
        <p className="text-neutral-500">View and manage your company details</p>
      </div>
      
      {/* Company Information Display Table */}
      {company && (
        <Card className="mb-6">
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="flex flex-col">
                <span className="text-sm font-medium text-neutral-500">Company ID</span>
                <span className="font-mono font-medium bg-slate-100 p-1 rounded inline-block text-primary border border-primary/20 text-base">{company.uniqueId || 'Loading...'}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-medium text-neutral-500">Name</span>
                <span>{company.name}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-medium text-neutral-500">Organization Type</span>
                <span>{company.organizationType || "—"}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-medium text-neutral-500">Industry</span>
                <span>{company.industry || "—"}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-medium text-neutral-500">Website</span>
                <span>{company.website || "—"}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-medium text-neutral-500">Phone</span>
                <span>{company.phone || "—"}</span>
              </div>
              
              {/* Description */}
              {company.description && (
                <div className="flex flex-col col-span-1 md:col-span-2 lg:col-span-3">
                  <span className="text-sm font-medium text-neutral-500">Description</span>
                  <span>{company.description}</span>
                </div>
              )}
              
              {/* Social Media */}
              {(company.linkedin || company.facebook || company.instagram || company.tiktok) && (
                <div className="flex flex-col col-span-1 md:col-span-2 lg:col-span-3">
                  <span className="text-sm font-medium text-neutral-500 mb-1">Social Media</span>
                  <div className="flex flex-wrap gap-2">
                    {company.linkedin && (
                      <a href={company.linkedin} target="_blank" rel="noopener noreferrer">
                        <Badge variant="secondary" className="flex items-center gap-1">
                          <Linkedin className="h-3 w-3" /> LinkedIn
                        </Badge>
                      </a>
                    )}
                    {company.facebook && (
                      <a href={company.facebook} target="_blank" rel="noopener noreferrer">
                        <Badge variant="secondary" className="flex items-center gap-1">
                          <Facebook className="h-3 w-3" /> Facebook
                        </Badge>
                      </a>
                    )}
                    {company.instagram && (
                      <a href={company.instagram} target="_blank" rel="noopener noreferrer">
                        <Badge variant="secondary" className="flex items-center gap-1">
                          <Instagram className="h-3 w-3" /> Instagram
                        </Badge>
                      </a>
                    )}
                    {company.tiktok && (
                      <a href={company.tiktok} target="_blank" rel="noopener noreferrer">
                        <Badge variant="secondary" className="flex items-center gap-1">
                          <SiTiktok className="h-3 w-3" /> TikTok
                        </Badge>
                      </a>
                    )}
                  </div>
                </div>
              )}
              
              {/* SIC Codes - Only for Limited Companies */}
              {company.organizationType === "Limited Company" && company.sicCodes && company.sicCodes.length > 0 && (
                <div className="flex flex-col col-span-1 md:col-span-2 lg:col-span-3">
                  <span className="text-sm font-medium text-neutral-500 mb-1">SIC Codes</span>
                  <div className="flex flex-wrap gap-2">
                    {company.sicCodes.map((code, index) => (
                      <Badge key={index} variant="outline" className="flex items-center gap-1">
                        <FileCode className="h-3 w-3" /> {code}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Directors - Only for Limited Companies */}
              {company.organizationType === "Limited Company" && company.directors && Array.isArray(company.directors) && company.directors.length > 0 && (
                <div className="flex flex-col col-span-1 md:col-span-2 lg:col-span-3">
                  <span className="text-sm font-medium text-neutral-500 mb-1">Directors</span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-1">
                    {company.directors.map((director, index) => (
                      <div key={index} className="flex items-center gap-2 p-2 border rounded-md">
                        <UserRound className="h-4 w-4 text-neutral-400" />
                        <div className="flex flex-col">
                          <span className="text-sm font-medium">{director.name}</span>
                          <span className="text-xs text-neutral-500">{director.email}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        {/* Company Information Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center">
                <Building2 className="mr-2 h-5 w-5" />
                <span>Company Information</span>
              </div>
              {canEdit && (
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={() => setExpandCompanyInfo(!expandCompanyInfo)}
                  type="button"
                >
                  {expandCompanyInfo ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </Button>
              )}
            </CardTitle>
            <CardDescription>
              Essential details about your business
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                {/* Company Logo */}
                <div className="flex flex-col items-center mb-4">
                  <div className="mb-2">
                    <Avatar className="h-24 w-24">
                      <AvatarImage src={logoPreview || company?.logo || ""} alt={company?.name || "Company Logo"} />
                      <AvatarFallback className="text-lg">
                        {company?.name?.substring(0, 2).toUpperCase() || "CO"}
                      </AvatarFallback>
                    </Avatar>
                  </div>
                  
                  {canEdit && (
                    <div>
                      <label htmlFor="logo-upload" className="cursor-pointer">
                        <div className="flex items-center gap-1 text-sm text-primary hover:underline">
                          <Upload className="h-3 w-3" />
                          <span>Upload Logo</span>
                        </div>
                        <input
                          id="logo-upload"
                          type="file"
                          className="hidden"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleLogoChange}
                          disabled={!canEdit}
                        />
                      </label>
                    </div>
                  )}
                </div>

                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Organization Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter organization name" {...field} disabled={!canEdit} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="organizationType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Organization Type</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        disabled={!canEdit}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select organization type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="Sole trader">Sole trader</SelectItem>
                          <SelectItem value="Limited Company">Limited Company</SelectItem>
                          <SelectItem value="Charity">Charity</SelectItem>
                          <SelectItem value="Community Interest Company">Community Interest Company</SelectItem>
                          <SelectItem value="Housing Association">Housing Association</SelectItem>
                          <SelectItem value="NHS Trust">NHS Trust</SelectItem>
                          <SelectItem value="Local Authority">Local Authority</SelectItem>
                          <SelectItem value="School">School</SelectItem>
                          <SelectItem value="Academy">Academy</SelectItem>
                          <SelectItem value="University">University</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Brief description of your organization" {...field} disabled={!canEdit} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="industry"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Industry</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Technology, Manufacturing, etc." {...field} disabled={!canEdit} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-neutral-500" />
                  <FormField
                    control={form.control}
                    name="website"
                    render={({ field }) => (
                      <FormItem className="flex-1">
                        <FormLabel>Website</FormLabel>
                        <FormControl>
                          <Input placeholder="https://example.com" {...field} disabled={!canEdit} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-neutral-500" />
                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem className="flex-1">
                        <FormLabel>Phone Number</FormLabel>
                        <FormControl>
                          <Input placeholder="+1 (123) 456-7890" {...field} disabled={!canEdit} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                
                {/* Social Media Handles */}
                <div className="space-y-3 mt-2">
                  <h3 className="text-sm font-medium">Social Media Handles</h3>
                  
                  <div className="flex items-center gap-2">
                    <Linkedin className="h-4 w-4 text-neutral-500" />
                    <FormField
                      control={form.control}
                      name="linkedin"
                      render={({ field }) => (
                        <FormItem className="flex-1">
                          <FormControl>
                            <Input placeholder="LinkedIn URL" {...field} disabled={!canEdit} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <Facebook className="h-4 w-4 text-neutral-500" />
                    <FormField
                      control={form.control}
                      name="facebook"
                      render={({ field }) => (
                        <FormItem className="flex-1">
                          <FormControl>
                            <Input placeholder="Facebook URL" {...field} disabled={!canEdit} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <Instagram className="h-4 w-4 text-neutral-500" />
                    <FormField
                      control={form.control}
                      name="instagram"
                      render={({ field }) => (
                        <FormItem className="flex-1">
                          <FormControl>
                            <Input placeholder="Instagram URL" {...field} disabled={!canEdit} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <SiTiktok className="h-4 w-4 text-neutral-500" />
                    <FormField
                      control={form.control}
                      name="tiktok"
                      render={({ field }) => (
                        <FormItem className="flex-1">
                          <FormControl>
                            <Input placeholder="TikTok URL" {...field} disabled={!canEdit} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
                
                {/* SIC Codes and Directors - Only for Limited Companies */}
                {organizationType === "Limited Company" && (
                  <>
                    {/* SIC Codes */}
                    <div className="space-y-3 mt-5 pt-4 border-t">
                      <h3 className="text-sm font-medium flex items-center">
                        <FileCode className="h-4 w-4 mr-1" />
                        SIC Codes
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <HelpCircle className="h-4 w-4 ml-1 text-neutral-400" />
                            </TooltipTrigger>
                            <TooltipContent className="max-w-xs">
                              <p>Standard Industrial Classification codes identify your company's economic activities</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </h3>
                      
                      <FormField
                        control={form.control}
                        name="sicCodes"
                        render={({ field }) => (
                          <FormItem>
                            <FormControl>
                              <div className="flex flex-col space-y-2">
                                <div className="flex gap-2">
                                  <Input 
                                    id="sicCode"
                                    placeholder="Add SIC code (e.g. 62020)" 
                                    value={sicCode}
                                    onChange={(e) => setSicCode(e.target.value)}
                                    disabled={!canEdit}
                                    className="flex-1"
                                  />
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    onClick={addSicCode}
                                    disabled={!canEdit || !sicCode}
                                  >
                                    <Plus className="h-4 w-4" />
                                  </Button>
                                </div>
                                
                                <div className="flex flex-wrap gap-2 mt-2">
                                  {field.value?.map((code, index) => (
                                    <Badge key={index} variant="outline" className="flex items-center gap-1 py-1.5">
                                      <FileCode className="h-3.5 w-3.5" />
                                      {code}
                                      {canEdit && (
                                        <X 
                                          className="h-3.5 w-3.5 ml-1 cursor-pointer text-muted-foreground hover:text-destructive" 
                                          onClick={() => removeSicCode(index)}
                                        />
                                      )}
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    
                    {/* Directors */}
                    <div className="space-y-3 mt-5 pt-4 border-t">
                      <h3 className="text-sm font-medium flex items-center">
                        <Users className="h-4 w-4 mr-1" />
                        Directors
                      </h3>
                      
                      <FormField
                        control={form.control}
                        name="directors"
                        render={({ field }) => (
                          <FormItem>
                            <FormControl>
                              <div className="flex flex-col space-y-4">
                                {canEdit && (
                                  <div className="space-y-2 p-3 border rounded-md">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                      <Input
                                        placeholder="Director name"
                                        value={directorName}
                                        onChange={(e) => setDirectorName(e.target.value)}
                                      />
                                      <Input
                                        placeholder="Director email"
                                        type="email"
                                        value={directorEmail}
                                        onChange={(e) => setDirectorEmail(e.target.value)}
                                      />
                                    </div>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={addDirector}
                                      disabled={!directorName || !directorEmail}
                                      className="w-full"
                                    >
                                      <Plus className="h-3.5 w-3.5 mr-1" /> Add Director
                                    </Button>
                                  </div>
                                )}
                                
                                <div className="grid grid-cols-1 gap-2">
                                  {field.value?.map((director, index) => (
                                    <div key={index} className="flex items-center justify-between gap-2 p-2 border rounded-md">
                                      <div className="flex items-center gap-2">
                                        <UserRound className="h-4 w-4 text-neutral-400" />
                                        <div className="flex flex-col">
                                          <span className="text-sm font-medium">{director.name}</span>
                                          <span className="text-xs text-neutral-500">{director.email}</span>
                                        </div>
                                      </div>
                                      {canEdit && (
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="icon"
                                          onClick={() => removeDirector(index)}
                                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </Button>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </>
                )}
                
                {canEdit && (
                  <Button 
                    type="submit" 
                    className="w-full mt-6"
                    disabled={updateCompany.isPending}
                  >
                    {updateCompany.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      "Save Changes"
                    )}
                  </Button>
                )}
              </form>
            </Form>
          </CardContent>
        </Card>
        
        {/* Address Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center">
                <MapPin className="mr-2 h-5 w-5" />
                <span>Company Address</span>
              </div>
              {canEdit && (
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={() => setExpandAddress(!expandAddress)}
                  type="button"
                >
                  {expandAddress ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </Button>
              )}
            </CardTitle>
            <CardDescription>
              Your business location information
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Street Address</FormLabel>
                      <FormControl>
                        <Input placeholder="123 Main St" {...field} disabled={!canEdit} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="city"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>City</FormLabel>
                        <FormControl>
                          <Input placeholder="City" {...field} disabled={!canEdit} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="state"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>State/Province</FormLabel>
                        <FormControl>
                          <Input placeholder="State" {...field} disabled={!canEdit} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="zipCode"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Zip/Postal Code</FormLabel>
                        <FormControl>
                          <Input placeholder="12345" {...field} disabled={!canEdit} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="country"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Country</FormLabel>
                        <FormControl>
                          <Input placeholder="Country" {...field} disabled={!canEdit} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                
                {canEdit && (
                  <Button 
                    type="submit" 
                    className="w-full mt-6"
                    disabled={updateCompany.isPending}
                  >
                    {updateCompany.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      "Save Changes"
                    )}
                  </Button>
                )}
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
      
      {/* Limited Company Specific Fields */}
      {organizationType === "Limited Company" && (
        <div className="space-y-6">
          {/* SIC Codes Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center">
                  <FileCode className="mr-2 h-5 w-5" />
                  <span>SIC Codes</span>
                </div>
                {canEdit && (
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    onClick={() => setExpandSicCodes(!expandSicCodes)}
                    type="button"
                  >
                    {expandSicCodes ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </Button>
                )}
              </CardTitle>
              <CardDescription>
                Standard Industrial Classification codes for your company
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  {(form.getValues("sicCodes") || []).map((code, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <FormField
                        control={form.control}
                        name={`sicCodes.${index}`}
                        render={({ field }) => (
                          <FormItem className="flex-1">
                            <FormControl>
                              <Input 
                                placeholder="e.g. 62020 - Computer consultancy activities" 
                                {...field} 
                                disabled={!canEdit} 
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      {canEdit && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeSicCode(index)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  ))}
                  
                  {canEdit && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-2"
                      onClick={() => addSicCode()}
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      Add SIC Code
                    </Button>
                  )}
                  
                  {canEdit && (
                    <Button 
                      type="submit" 
                      className="w-full mt-6"
                      disabled={updateCompany.isPending}
                    >
                      {updateCompany.isPending ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        "Save Changes"
                      )}
                    </Button>
                  )}
                </form>
              </Form>
            </CardContent>
          </Card>
          
          {/* Directors Card */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center">
                  <Users className="mr-2 h-5 w-5" />
                  <span>Company Directors</span>
                </div>
                {canEdit && (
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    onClick={() => setExpandDirectors(!expandDirectors)}
                    type="button"
                  >
                    {expandDirectors ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </Button>
                )}
              </CardTitle>
              <CardDescription>
                Directors of your limited company
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  {(form.getValues("directors") || []).map((director, index) => (
                    <div key={index} className="space-y-4 p-4 border rounded-lg">
                      <div className="flex justify-between items-center">
                        <h4 className="text-sm font-medium">Director {index + 1}</h4>
                        {canEdit && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeDirector(index)}
                            className="h-8 w-8"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                      
                      <FormField
                        control={form.control}
                        name={`directors.${index}.name`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Full Name</FormLabel>
                            <FormControl>
                              <Input placeholder="John Smith" {...field} disabled={!canEdit} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name={`directors.${index}.email`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Email Address</FormLabel>
                            <FormControl>
                              <Input placeholder="john.smith@example.com" {...field} disabled={!canEdit} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  ))}
                  
                  {canEdit && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-2"
                      onClick={() => addDirector()}
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      Add Director
                    </Button>
                  )}
                  
                  {canEdit && (
                    <Button 
                      type="submit" 
                      className="w-full mt-6"
                      disabled={updateCompany.isPending}
                    >
                      {updateCompany.isPending ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        "Save Changes"
                      )}
                    </Button>
                  )}
                </form>
              </Form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
