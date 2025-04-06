import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { z } from "zod";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { insertCompanySchema, Company, directorSchema, type Director } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { 
  Loader2, Building2, Globe, Phone, MapPin, Upload, Linkedin, 
  Facebook, Instagram, ChevronDown, ChevronUp, Plus, Trash2, Edit, Save, X, UserRound,
  AlertCircle, Twitter, FileText as FileCode, Users, HelpCircle
} from "lucide-react";
import { SiTiktok } from "react-icons/si";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

// Create a form schema
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

const companyFormSchema = insertCompanySchema.extend({
  directors: z.array(directorSchema).default([]),
  twitter: z.string().optional().nullable().transform(val => val || ""),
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
}).partial().transform(data => ({
  ...data,
  name: data.name || "",
  organizationType: data.organizationType || "",
  description: data.description || "",
  industry: data.industry || "",
  website: data.website || "",
  phone: data.phone || "",
  address: data.address || "",
  city: data.city || "",
  state: data.state || "",
  zipCode: data.zipCode || "",
  country: data.country || "",
  linkedin: data.linkedin || "",
  facebook: data.facebook || "",
  instagram: data.instagram || "",
  tiktok: data.tiktok || "",
}));

type CompanyFormValues = z.infer<typeof companyFormSchema>;

export default function OrganisationProfile() {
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
        title: "Organisation ID Updated",
        description: "Your organisation's unique identifier has been generated.",
      });
    },
    onError: (error: any) => {
      console.error("Failed to update organisation ID:", error);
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
  
  // Section expansion states
  const [expandOrgInfo, setExpandOrgInfo] = useState<boolean>(false);
  const [expandAddress, setExpandAddress] = useState<boolean>(false);
  const [expandSocialMedia, setExpandSocialMedia] = useState<boolean>(false);
  const [expandDirectors, setExpandDirectors] = useState<boolean>(false);
  
  // Director state
  const [directorName, setDirectorName] = useState<string>("");
  const [directorEmail, setDirectorEmail] = useState<string>("");
  
  // Set up form
  const form = useForm<CompanyFormValues>({
    resolver: zodResolver(companyFormSchema),
    defaultValues: {
      uniqueId: "",
      name: "",
      organizationType: "",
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
      twitter: "",
      directors: [],
      logo: "",
      logoFile: undefined,
    },
  });
  
  // Watch organization type to conditionally render fields
  const organizationType = form.watch("organizationType");
  
  // Update form values when company data is loaded
  useEffect(() => {
    if (company) {
      // Ensure directors is always an array
      const directors = Array.isArray(company.directors) ? company.directors : [];
      
      // Create a type-safe form data object
      const formData: CompanyFormValues = {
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
        // Add Twitter even if it doesn't exist in the current company object
        twitter: (company as any).twitter || "",
        // Directors information
        directors: directors,
        logo: company.logo || "",
      };
      
      form.reset(formData);
      
      // Collapse all form sections by default
      setExpandOrgInfo(false);
      setExpandAddress(false);
      setExpandSocialMedia(false);
      setExpandDirectors(false);
    }
  }, [company, form]);
  
  // Update company mutation
  const updateCompany = useMutation({
    mutationFn: async (data: CompanyFormValues) => {
      // If a logo file is included, convert it to a data URL
      if (data.logoFile && data.logoFile instanceof File) {
        const reader = new FileReader();
        const logoDataUrl = await new Promise<string>((resolve) => {
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(data.logoFile as File);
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
      
      // Collapse the form sections after successful update
      setExpandOrgInfo(false);
      setExpandAddress(false);
      setExpandSocialMedia(false);
      setExpandDirectors(false);
      
      toast({
        title: "Organisation profile updated",
        description: "Your organisation information has been successfully updated.",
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
        <div className="grid grid-cols-1 gap-6">
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }
  
  return (
    <div className="w-full">
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-neutral-800 mb-1">Organisation Profile</h2>
        <p className="text-neutral-500">View and manage your organisation details</p>
      </div>
      
      {/* Organisation Information Display Card */}
      {company && (
        <Card className="mb-6">
          <CardContent className="pt-6">
            <div className="flex items-center space-x-4 mb-4">
              <Avatar className="h-16 w-16">
                <AvatarImage src={logoPreview || company?.logo || ""} alt={company?.name || "Organisation Logo"} />
                <AvatarFallback className="text-lg">
                  {company?.name?.substring(0, 2).toUpperCase() || "ORG"}
                </AvatarFallback>
              </Avatar>
              <div>
                <h3 className="text-lg font-semibold">{company.name || "Your Organisation"}</h3>
                <p className="text-sm text-muted-foreground">ID: {company.uniqueId || 'Loading...'}</p>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* First column */}
              <div className="space-y-3">
                <div>
                  <h4 className="text-sm font-medium text-neutral-500">Organisation Type</h4>
                  <p>{company.organizationType || "—"}</p>
                </div>
                <div>
                  <h4 className="text-sm font-medium text-neutral-500">Industry</h4>
                  <p>{company.industry || "—"}</p>
                </div>
              </div>
              
              {/* Second column */}
              <div className="space-y-3">
                <div>
                  <h4 className="text-sm font-medium text-neutral-500">Website</h4>
                  <p>{company.website || "—"}</p>
                </div>
                <div>
                  <h4 className="text-sm font-medium text-neutral-500">Phone</h4>
                  <p>{company.phone || "—"}</p>
                </div>
              </div>
              
              {/* Third column */}
              <div className="space-y-3">
                <div>
                  <h4 className="text-sm font-medium text-neutral-500">Address</h4>
                  <p>
                    {company.address ? (
                      <>
                        {company.address}
                        {company.city && <>, {company.city}</>}
                        {company.state && <>, {company.state}</>}
                        {company.zipCode && <> {company.zipCode}</>}
                        {company.country && <>, {company.country}</>}
                      </>
                    ) : (
                      "—"
                    )}
                  </p>
                </div>
              </div>
            </div>
            
            {/* Description (full width) */}
            {company.description && (
              <div className="mt-6">
                <h4 className="text-sm font-medium text-neutral-500">Description</h4>
                <p className="mt-1">{company.description}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
      
      {/* Social Media Section */}
      {company && (
        <Card className="mb-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-md font-medium flex items-center">
              <Globe className="mr-2 h-5 w-5" />
              Social Media Profiles
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              {company.linkedin ? (
                <a href={company.linkedin} target="_blank" rel="noopener noreferrer">
                  <Badge variant="secondary" className="flex items-center gap-1">
                    <Linkedin className="h-4 w-4" /> LinkedIn
                  </Badge>
                </a>
              ) : canEdit ? (
                <Badge variant="outline" className="text-muted-foreground">No LinkedIn profile</Badge>
              ) : null}
              
              {company.facebook ? (
                <a href={company.facebook} target="_blank" rel="noopener noreferrer">
                  <Badge variant="secondary" className="flex items-center gap-1">
                    <Facebook className="h-4 w-4" /> Facebook
                  </Badge>
                </a>
              ) : canEdit ? (
                <Badge variant="outline" className="text-muted-foreground">No Facebook profile</Badge>
              ) : null}
              
              {company.instagram ? (
                <a href={company.instagram} target="_blank" rel="noopener noreferrer">
                  <Badge variant="secondary" className="flex items-center gap-1">
                    <Instagram className="h-4 w-4" /> Instagram
                  </Badge>
                </a>
              ) : canEdit ? (
                <Badge variant="outline" className="text-muted-foreground">No Instagram profile</Badge>
              ) : null}
              
              {(company as any).twitter ? (
                <a href={(company as any).twitter} target="_blank" rel="noopener noreferrer">
                  <Badge variant="secondary" className="flex items-center gap-1">
                    <Twitter className="h-4 w-4" /> Twitter (X)
                  </Badge>
                </a>
              ) : canEdit ? (
                <Badge variant="outline" className="text-muted-foreground">No Twitter profile</Badge>
              ) : null}
              
              {company.tiktok ? (
                <a href={company.tiktok} target="_blank" rel="noopener noreferrer">
                  <Badge variant="secondary" className="flex items-center gap-1">
                    <SiTiktok className="h-4 w-4" /> TikTok
                  </Badge>
                </a>
              ) : canEdit ? (
                <Badge variant="outline" className="text-muted-foreground">No TikTok profile</Badge>
              ) : null}
              
              {!company.linkedin && !company.facebook && !company.instagram && !(company as any).twitter && !company.tiktok && (
                <div className="text-muted-foreground text-sm">
                  No social media profiles added yet.
                </div>
              )}
            </div>
          </CardContent>
          <CardFooter className="pt-0">
            {canEdit && (
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setExpandSocialMedia(!expandSocialMedia)}
                className="flex items-center mt-2 text-sm"
              >
                {expandSocialMedia ? "Cancel" : "Update Social Media Profiles"}
                {expandSocialMedia ? <X className="ml-2 h-4 w-4" /> : <Edit className="ml-2 h-4 w-4" />}
              </Button>
            )}
          </CardFooter>
        </Card>
      )}
      
      {/* Directors Section - Only for Limited Companies */}
      {company && company.organizationType === "Limited Company" && (
        <Card className="mb-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-md font-medium flex items-center">
              <Users className="mr-2 h-5 w-5" />
              Directors
            </CardTitle>
          </CardHeader>
          <CardContent>
            {company.directors && Array.isArray(company.directors) && company.directors.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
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
            ) : (
              <div className="text-muted-foreground text-sm">
                No directors added yet.
              </div>
            )}
          </CardContent>
          <CardFooter className="pt-0">
            {canEdit && (
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setExpandDirectors(!expandDirectors)}
                className="flex items-center mt-2 text-sm"
              >
                {expandDirectors ? "Cancel" : "Update Directors"}
                {expandDirectors ? <X className="ml-2 h-4 w-4" /> : <Edit className="ml-2 h-4 w-4" />}
              </Button>
            )}
          </CardFooter>
        </Card>
      )}
      
      {/* Collapsible Form Cards */}
      <Form {...form} className="w-full">
        <form onSubmit={form.handleSubmit(onSubmit)} className="w-full max-w-full">
          {/* Organisation Information Form */}
          <Card className={`mb-4 w-full ${expandOrgInfo ? "" : "hover:bg-accent/40 h-14"}`}>
            <CardHeader 
              className={`cursor-pointer ${expandOrgInfo ? "pb-3" : "pb-2"}`}
              onClick={() => setExpandOrgInfo(!expandOrgInfo)}
            >
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center">
                  <Building2 className="mr-2 h-5 w-5" />
                  <span>Organisation Information</span>
                </div>
                {canEdit && (
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setExpandOrgInfo(!expandOrgInfo);
                    }}
                  >
                    {expandOrgInfo ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </Button>
                )}
              </CardTitle>
              {!expandOrgInfo && (
                <CardDescription>
                  Click to edit essential details about your organisation
                </CardDescription>
              )}
            </CardHeader>
            
            {expandOrgInfo && (
              <CardContent className="w-full">
                <div className="space-y-4 w-full">
                  {/* Logo Upload */}
                  <div className="flex flex-col items-center mb-4">
                    <div className="mb-2">
                      <Avatar className="h-24 w-24">
                        <AvatarImage src={logoPreview || company?.logo || ""} alt={company?.name || "Organisation Logo"} />
                        <AvatarFallback className="text-lg">
                          {company?.name?.substring(0, 2).toUpperCase() || "ORG"}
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
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Organisation Name</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter organisation name" {...field} disabled={!canEdit} />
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
                          <FormLabel>Organisation Type</FormLabel>
                          <Select
                            onValueChange={field.onChange}
                            value={field.value || ""}
                            disabled={!canEdit}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select organisation type" />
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
                  </div>
                  
                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Textarea placeholder="Brief description of your organisation" {...field} disabled={!canEdit} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="industry"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Industry</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. Construction, Healthcare" {...field} disabled={!canEdit} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="website"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Website</FormLabel>
                          <FormControl>
                            <Input placeholder="https://example.com" {...field} disabled={!canEdit} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Phone Number</FormLabel>
                        <FormControl>
                          <Input placeholder="+1 (123) 456-7890" {...field} disabled={!canEdit} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  {canEdit && (
                    <div className="flex justify-end mt-6">
                      <Button 
                        variant="outline" 
                        type="button" 
                        className="mr-2"
                        onClick={() => setExpandOrgInfo(false)}
                      >
                        Cancel
                      </Button>
                      <Button 
                        type="submit" 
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
                    </div>
                  )}
                </div>
              </CardContent>
            )}
          </Card>
          
          {/* Company Address Form */}
          <Card className={`mb-4 w-full ${expandAddress ? "" : "hover:bg-accent/40 h-14"}`}>
            <CardHeader 
              className={`cursor-pointer ${expandAddress ? "pb-3" : "pb-2"}`}
              onClick={() => setExpandAddress(!expandAddress)}
            >
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center">
                  <MapPin className="mr-2 h-5 w-5" />
                  <span>Organisation Address</span>
                </div>
                {canEdit && (
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setExpandAddress(!expandAddress);
                    }}
                  >
                    {expandAddress ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </Button>
                )}
              </CardTitle>
              {!expandAddress && (
                <CardDescription>
                  Click to edit your organisation's address details
                </CardDescription>
              )}
            </CardHeader>
            
            {expandAddress && (
              <CardContent className="w-full">
                <div className="space-y-4 w-full">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="address"
                      render={({ field }) => (
                        <FormItem className="md:col-span-2">
                          <FormLabel>Street Address</FormLabel>
                          <FormControl>
                            <Input placeholder="Street address" {...field} disabled={!canEdit} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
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
                          <FormLabel>State/Province/Region</FormLabel>
                          <FormControl>
                            <Input placeholder="State/Province/Region" {...field} disabled={!canEdit} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="zipCode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Postal/Zip Code</FormLabel>
                          <FormControl>
                            <Input placeholder="Postal/Zip code" {...field} disabled={!canEdit} />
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
                    <div className="flex justify-end mt-6">
                      <Button 
                        variant="outline" 
                        type="button" 
                        className="mr-2"
                        onClick={() => setExpandAddress(false)}
                      >
                        Cancel
                      </Button>
                      <Button 
                        type="submit" 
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
                    </div>
                  )}
                </div>
              </CardContent>
            )}
          </Card>
          
          {/* Social Media Form */}
          <Card className={`mb-4 w-full ${expandSocialMedia ? "" : "hover:bg-accent/40 h-14"}`}>
            <CardHeader 
              className={`cursor-pointer ${expandSocialMedia ? "pb-3" : "pb-2"}`}
              onClick={() => setExpandSocialMedia(!expandSocialMedia)}
            >
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center">
                  <Globe className="mr-2 h-5 w-5" />
                  <span>Social Media Profiles</span>
                </div>
                {canEdit && (
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setExpandSocialMedia(!expandSocialMedia);
                    }}
                  >
                    {expandSocialMedia ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </Button>
                )}
              </CardTitle>
              {!expandSocialMedia && (
                <CardDescription>
                  Click to edit your organisation's social media profiles
                </CardDescription>
              )}
            </CardHeader>
            
            {expandSocialMedia && (
              <CardContent className="w-full">
                <div className="space-y-4 w-full">
                  <Alert className="bg-blue-50 border-blue-200">
                    <AlertCircle className="h-4 w-4 text-blue-600" />
                    <AlertTitle className="text-blue-700 text-sm">Tip</AlertTitle>
                    <AlertDescription className="text-blue-600 text-sm">
                      Enter the full URL to your social media profiles, including 'https://'
                    </AlertDescription>
                  </Alert>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="linkedin"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center gap-1">
                            <Linkedin className="h-4 w-4" />
                            LinkedIn
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="https://linkedin.com/company/your-company" {...field} disabled={!canEdit} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="facebook"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center gap-1">
                            <Facebook className="h-4 w-4" />
                            Facebook
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="https://facebook.com/your-company" {...field} disabled={!canEdit} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="twitter"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center gap-1">
                            <Twitter className="h-4 w-4" />
                            Twitter (X)
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="https://twitter.com/your-company" {...field} disabled={!canEdit} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="instagram"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center gap-1">
                            <Instagram className="h-4 w-4" />
                            Instagram
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="https://instagram.com/your-company" {...field} disabled={!canEdit} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="tiktok"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center gap-1">
                            <SiTiktok className="h-4 w-4" />
                            TikTok
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="https://tiktok.com/@your-company" {...field} disabled={!canEdit} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  {canEdit && (
                    <div className="flex justify-end mt-6">
                      <Button 
                        variant="outline" 
                        type="button" 
                        className="mr-2"
                        onClick={() => setExpandSocialMedia(false)}
                      >
                        Cancel
                      </Button>
                      <Button 
                        type="submit" 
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
                    </div>
                  )}
                </div>
              </CardContent>
            )}
          </Card>
          
          {/* Directors Form - Only for Limited Companies */}
          {company && company.organizationType === "Limited Company" && (
            <Card className={`mb-4 w-full ${expandDirectors ? "" : "hover:bg-accent/40 h-14"}`}>
              <CardHeader 
                className={`cursor-pointer ${expandDirectors ? "pb-3" : "pb-2"}`}
                onClick={() => setExpandDirectors(!expandDirectors)}
              >
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center">
                    <Users className="mr-2 h-5 w-5" />
                    <span>Directors</span>
                  </div>
                  {canEdit && (
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpandDirectors(!expandDirectors);
                      }}
                    >
                      {expandDirectors ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </Button>
                  )}
                </CardTitle>
                {!expandDirectors && (
                  <CardDescription>
                    Click to manage your organisation's directors
                  </CardDescription>
                )}
              </CardHeader>
              
              {expandDirectors && (
                <CardContent className="w-full">
                  <div className="space-y-4 w-full">
                    <div className="space-y-2">
                      <h4 className="text-sm font-medium">Current Directors</h4>
                      <FormField
                        control={form.control}
                        name="directors"
                        render={({ field }) => (
                          <>
                            {field.value && field.value.length > 0 ? (
                              <div className="space-y-2">
                                {field.value.map((director, index) => (
                                  <div key={index} className="flex justify-between items-center p-2 border rounded-md">
                                    <div className="flex items-center gap-2">
                                      <UserRound className="h-4 w-4 text-neutral-400" />
                                      <div>
                                        <p className="text-sm font-medium">{director.name}</p>
                                        <p className="text-xs text-neutral-500">{director.email}</p>
                                      </div>
                                    </div>
                                    {canEdit && (
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => removeDirector(index)}
                                        type="button"
                                      >
                                        <Trash2 className="h-4 w-4 text-red-500" />
                                      </Button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-sm text-muted-foreground">No directors added yet.</p>
                            )}
                          </>
                        )}
                      />
                    </div>
                    
                    {canEdit && (
                      <>
                        <Separator />
                        <h4 className="text-sm font-medium">Add Director</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <FormLabel htmlFor="directorName">Name</FormLabel>
                            <Input
                              id="directorName"
                              value={directorName}
                              onChange={(e) => setDirectorName(e.target.value)}
                              placeholder="Director's name"
                            />
                          </div>
                          <div>
                            <FormLabel htmlFor="directorEmail">Email</FormLabel>
                            <Input
                              id="directorEmail"
                              value={directorEmail}
                              onChange={(e) => setDirectorEmail(e.target.value)}
                              placeholder="Director's email"
                            />
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="mt-2"
                          onClick={addDirector}
                          type="button"
                          disabled={!directorName.trim() || !directorEmail.trim()}
                        >
                          <Plus className="h-4 w-4 mr-1" /> Add Director
                        </Button>
                        
                        <div className="flex justify-end mt-6">
                          <Button 
                            variant="outline" 
                            type="button" 
                            className="mr-2"
                            onClick={() => setExpandDirectors(false)}
                          >
                            Cancel
                          </Button>
                          <Button 
                            type="submit" 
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
                        </div>
                      </>
                    )}
                  </div>
                </CardContent>
              )}
            </Card>
          )}
        </form>
      </Form>
    </div>
  );
}