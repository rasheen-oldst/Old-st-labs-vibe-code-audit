import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { z } from "zod";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { insertCompanySchema, Company, directorSchema, type Director } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { 
  Loader2, Building2, Globe, Phone, MapPin, Upload, Linkedin, 
  Facebook, Instagram, ChevronDown, ChevronUp, Plus, Trash2, Edit, Save, X, UserRound,
  AlertCircle, Twitter, FileText as FileCode, Users, HelpCircle, Leaf, Share2, Link as LinkIcon, 
  Copy, CheckCircle, Youtube as YoutubeIcon, ImageIcon
} from "lucide-react";
import { SiTiktok } from "react-icons/si";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ImageGallery } from "@/components/company-profile/image-gallery";
import { CompanyImageForm } from "@/components/company-profile/image-upload-form";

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
  companyNumber: data.companyNumber || "",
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
  const [expandSocialMedia, setExpandSocialMedia] = useState<boolean>(false);
  const [expandSicCodes, setExpandSicCodes] = useState<boolean>(false);
  const [expandDirectors, setExpandDirectors] = useState<boolean>(false);
  const [expandESG, setExpandESG] = useState<boolean>(false);
  const [expandImageGallery, setExpandImageGallery] = useState<boolean>(false);
  
  // Share link state and handlers
  const [showShareLink, setShowShareLink] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  
  const handleCopyLink = () => {
    if (company?.uniqueId) {
      const publicProfileUrl = `${window.location.origin}/public/companies/${company.uniqueId}`;
      navigator.clipboard.writeText(publicProfileUrl)
        .then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
          toast({
            title: "Link copied!",
            description: "Public profile link copied to clipboard"
          });
        })
        .catch(error => {
          console.error("Failed to copy link: ", error);
          toast({
            title: "Failed to copy link",
            description: "Please try again",
            variant: "destructive"
          });
        });
    }
  };
  
  // Set up form
  const form = useForm<CompanyFormValues>({
    resolver: zodResolver(companyFormSchema),
    defaultValues: {
      uniqueId: "",
      name: "",
      organizationType: "",
      companyNumber: "",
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
      youtube: "",
      directors: [],
      logo: "",
      logoFile: undefined,
      sicCodes: [],
      // ESG criteria
      isCarbonNeutral: false,
      isFemaleOwned: false,
      isLGBTOwned: false,
      isVeteranBusiness: false,
      isSmallBusiness: false,
      isMinorityOwned: false,
      isDbsChecked: false,
      isIso14001: false,
      isSocialValueBusiness: false,
    },
  });
  
  // Watch organization type to conditionally render fields
  const organizationType = form.watch("organizationType");
  
  // Update form values when company data is loaded
  useEffect(() => {
    if (company) {
      // Ensure directors is always an array
      const directors = Array.isArray(company.directors) ? company.directors : [];
      
      // Ensure SIC codes is always an array
      const sicCodes = Array.isArray(company.sicCodes) ? company.sicCodes : [];
      
      // Create a type-safe form data object
      const formData: CompanyFormValues = {
        uniqueId: company.uniqueId || "",
        name: company.name || "",
        organizationType: company.organizationType || "",
        companyNumber: company.companyNumber || "",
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
        // Add Twitter and YouTube
        twitter: (company as any).twitter || "",
        youtube: company.youtube || "",
        // Directors information
        directors: directors,
        sicCodes: sicCodes,
        logo: company.logo || "",
        // ESG criteria
        isCarbonNeutral: (company as any).isCarbonNeutral || false,
        isFemaleOwned: (company as any).isFemaleOwned || false,
        isLGBTOwned: (company as any).isLGBTOwned || false,
        isVeteranBusiness: (company as any).isVeteranBusiness || false,
        isSmallBusiness: (company as any).isSmallBusiness || false,
        isMinorityOwned: (company as any).isMinorityOwned || false,
        isDbsChecked: (company as any).isDbsChecked || false,
        isIso14001: (company as any).isIso14001 || false,
        isSocialValueBusiness: (company as any).isSocialValueBusiness || false,
      };
      
      form.reset(formData);
      
      // Auto-collapse sections if they contain data
      setExpandOrgInfo(false);
      setExpandSocialMedia(
        !company.linkedin && 
        !company.facebook && 
        !company.instagram && 
        !company.tiktok && 
        !(company as any).twitter &&
        !company.youtube
      );
      setExpandSicCodes(sicCodes.length === 0);
      setExpandDirectors(directors.length === 0);
      setExpandImageGallery(false);
    }
  }, [company, form]);
  
  // Auto-fetch SIC codes when UK company with company number is detected
  useEffect(() => {
    const country = form.watch("country");
    const companyNumber = form.watch("companyNumber");
    
    // Check if it's a UK company with a company number
    if (
      canEdit && 
      country && 
      ["United Kingdom", "England", "Scotland", "Wales", "Northern Ireland"].includes(country) && 
      companyNumber &&
      !fetchingSicCodes // Prevent multiple concurrent fetches
    ) {
      const sicCodes = form.getValues("sicCodes") || [];
      
      // Only auto-fetch if no SIC codes are already present
      if (sicCodes.length === 0) {
        console.log("Auto-fetching SIC codes for UK company:", companyNumber);
        fetchSicCodesFromCompaniesHouse();
      }
    }
  }, [form.watch("country"), form.watch("companyNumber"), canEdit, fetchingSicCodes, fetchSicCodesFromCompaniesHouse, form]);
  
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
      setExpandSocialMedia(false);
      setExpandSicCodes(false);
      setExpandDirectors(false);
      setExpandESG(false);
      setExpandImageGallery(false);
      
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
  
  // Function to add SIC code
  const addSicCode = () => {
    const currentCodes = form.getValues("sicCodes") || [];
    form.setValue("sicCodes", [...currentCodes, ""]);
  };
  
  // Function to remove SIC code
  const removeSicCode = (index: number) => {
    const currentCodes = form.getValues("sicCodes") || [];
    const newCodes = [...currentCodes];
    newCodes.splice(index, 1);
    form.setValue("sicCodes", newCodes);
  };
  
  // Companies House SIC code fetching
  const [fetchingSicCodes, setFetchingSicCodes] = useState<boolean>(false);
  
  // Function to fetch SIC codes from Companies House
  const fetchSicCodesFromCompaniesHouse = useCallback(async () => {
    try {
      // Get the company number from the form
      const companyNumber = form.getValues("companyNumber");
      
      if (!companyNumber) {
        toast({
          title: "Company Number Required",
          description: "Please enter a valid UK company registration number first.",
          variant: "destructive",
        });
        return;
      }
      
      setFetchingSicCodes(true);
      
      // Clean the company number (remove any spaces or special characters)
      const cleanCompanyNumber = companyNumber.replace(/[^0-9a-zA-Z]/g, "");
      
      // Call our Companies House API endpoint
      const response = await fetch(`/api/companies-house/${cleanCompanyNumber}`);
      
      if (!response.ok) {
        if (response.status === 404) {
          toast({
            title: "Company Not Found",
            description: "The company registration number could not be found in the Companies House database.",
            variant: "destructive",
          });
        } else {
          toast({
            title: "API Error",
            description: "Failed to fetch SIC codes from Companies House. Please try again later.",
            variant: "destructive",
          });
        }
        return;
      }
      
      const data = await response.json();
      
      // If no SIC codes returned
      if (!data.sicCodes || data.sicCodes.length === 0) {
        toast({
          title: "No SIC Codes Found",
          description: "This company has no SIC codes registered with Companies House.",
          variant: "destructive",
        });
        return;
      }
      
      // Update the form with the new SIC codes
      form.setValue("sicCodes", data.sicCodes);
      
      toast({
        title: "SIC Codes Retrieved",
        description: `Successfully fetched ${data.sicCodes.length} SIC code(s) for ${data.companyName}.`,
      });
    } catch (error) {
      console.error("Error fetching SIC codes:", error);
      toast({
        title: "Error",
        description: "An unexpected error occurred while fetching SIC codes.",
        variant: "destructive",
      });
    } finally {
      setFetchingSicCodes(false);
    }
  }, [form, toast]);
  
  // Function to add director
  const addDirector = () => {
    const currentDirectors = form.getValues("directors") || [];
    form.setValue("directors", [
      ...currentDirectors, 
      { 
        name: "", 
        email: "",
        position: ""
      }
    ]);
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
    <div className="w-full space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-neutral-800 mb-1">Organisation Profile</h2>
        <p className="text-neutral-500">View and manage your organisation details</p>
      </div>
      
      {/* Organisation Information Display Card */}
      {company && (
        <Card className="w-full">
          <CardContent className="pt-6">
            <div className="flex justify-between mb-4">
              {/* Company logo and info */}
              <div className="flex items-center space-x-4">
                <Avatar className="h-16 w-16">
                  <AvatarImage src={logoPreview || company?.logo || ""} alt={company?.name || "Organisation Logo"} />
                  <AvatarFallback className="text-lg">
                    {company?.name?.substring(0, 2).toUpperCase() || "ORG"}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h3 className="text-lg font-semibold">{company.name || "Your Organisation"}</h3>
                  <p className="text-sm text-muted-foreground">ID: {company.uniqueId || 'Loading...'}</p>
                  {company.companyNumber && (
                    <p className="text-sm text-muted-foreground">Company Number: {company.companyNumber}</p>
                  )}
                </div>
              </div>
              
              {/* Share profile button */}
              {company?.uniqueId && (
                <div className="flex items-center justify-center">
                  <a
                    href={`${window.location.origin}/public/companies/${company.uniqueId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mr-2"
                  >
                    <Button 
                      variant="outline" 
                      size="sm"
                      className="flex items-center gap-1"
                    >
                      <Share2 className="h-4 w-4" />
                      View Public Profile
                    </Button>
                  </a>
                  
                  <Button 
                    variant="ghost" 
                    size="sm"
                    className="flex items-center gap-1"
                    onClick={() => setShowShareLink(!showShareLink)}
                  >
                    <Copy className="h-4 w-4" />
                    Copy Link
                  </Button>
                  
                  {/* Share link dropdown */}
                  {showShareLink && (
                    <div className="absolute z-10 mt-2 p-3 bg-white border rounded-md shadow-md right-5 sm:right-auto">
                      <p className="text-sm text-muted-foreground mb-2">Share this public profile with others:</p>
                      <div className="flex items-center gap-2 p-2 bg-gray-50 rounded mb-2">
                        <LinkIcon className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                        <span className="text-sm truncate max-w-[200px]">
                          {`${window.location.origin}/public/companies/${company.uniqueId}`}
                        </span>
                      </div>
                      <Button 
                        variant="secondary" 
                        size="sm" 
                        className="w-full flex items-center justify-center gap-1"
                        onClick={handleCopyLink}
                      >
                        {copied ? (
                          <>
                            <CheckCircle className="h-4 w-4" />
                            Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4" />
                            Copy Link
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </div>
              )}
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
            
            {/* Directors Section */}
            {Array.isArray(company.directors) && company.directors.length > 0 && (
              <div className="mt-6">
                <h4 className="text-sm font-medium text-neutral-500">Company Directors</h4>
                <div className="mt-2 flex flex-wrap gap-3">
                  {company.directors.map((director, idx) => (
                    director.name && (
                      <Badge key={idx} variant="outline" className="flex items-center gap-1 py-1">
                        <UserRound className="h-3 w-3 text-muted-foreground" />
                        <span>{director.name}</span>
                        {director.position && <span className="text-muted-foreground text-xs">({director.position})</span>}
                      </Badge>
                    )
                  ))}
                </div>
              </div>
            )}
              
            {/* Description (full width) */}
            {company.description && (
              <div className="mt-6">
                <h4 className="text-sm font-medium text-neutral-500">Description</h4>
                <p className="mt-1">{company.description}</p>
              </div>
            )}
            
            {/* Social Media Profiles (show only if at least one is available) */}
            {(company.linkedin || company.facebook || company.instagram || company.twitter || company.tiktok || company.youtube) && (
              <div className="mt-6">
                <h4 className="text-sm font-medium text-neutral-500">Social Media</h4>
                <div className="flex flex-wrap gap-2 mt-2">
                  {company.linkedin && (
                    <a href={company.linkedin} target="_blank" rel="noopener noreferrer">
                      <Badge variant="secondary" className="flex items-center gap-1">
                        <Linkedin className="h-4 w-4" /> LinkedIn
                      </Badge>
                    </a>
                  )}
                  
                  {company.twitter && (
                    <a href={company.twitter} target="_blank" rel="noopener noreferrer">
                      <Badge variant="secondary" className="flex items-center gap-1">
                        <Twitter className="h-4 w-4" /> Twitter/X
                      </Badge>
                    </a>
                  )}
                  
                  {company.facebook && (
                    <a href={company.facebook} target="_blank" rel="noopener noreferrer">
                      <Badge variant="secondary" className="flex items-center gap-1">
                        <Facebook className="h-4 w-4" /> Facebook
                      </Badge>
                    </a>
                  )}
                  
                  {company.instagram && (
                    <a href={company.instagram} target="_blank" rel="noopener noreferrer">
                      <Badge variant="secondary" className="flex items-center gap-1">
                        <Instagram className="h-4 w-4" /> Instagram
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
                  
                  {company.youtube && (
                    <a href={company.youtube} target="_blank" rel="noopener noreferrer">
                      <Badge variant="secondary" className="flex items-center gap-1">
                        <YoutubeIcon className="h-4 w-4" /> YouTube
                      </Badge>
                    </a>
                  )}
                </div>
              </div>
            )}
            
            {/* ESG Criteria (show if any are selected) */}
            {((company as any).isCarbonNeutral || 
              (company as any).isFemaleOwned || 
              (company as any).isLGBTOwned || 
              (company as any).isVeteranBusiness || 
              (company as any).isSmallBusiness || 
              (company as any).isMinorityOwned || 
              (company as any).isDbsChecked || 
              (company as any).isIso14001 || 
              (company as any).isSocialValueBusiness ||
              (company as any).isDisabilityOwned ||
              (company as any).isBCorpCertified ||
              (company as any).isLivingWageEmployer) && (
              <div className="mt-6">
                <h4 className="text-sm font-medium text-neutral-500">ESG Criteria</h4>
                <div className="flex flex-wrap gap-2 mt-2">
                  {(company as any).isCarbonNeutral && <Badge variant="outline" className="bg-green-50">Carbon Neutral</Badge>}
                  {(company as any).isFemaleOwned && <Badge variant="outline" className="bg-purple-50">Female Owned</Badge>}
                  {(company as any).isLGBTOwned && <Badge variant="outline" className="bg-pink-50">LGBT Owned</Badge>}
                  {(company as any).isVeteranBusiness && <Badge variant="outline" className="bg-blue-50">Veteran Business</Badge>}
                  {(company as any).isSmallBusiness && <Badge variant="outline" className="bg-yellow-50">Small Business</Badge>}
                  {(company as any).isMinorityOwned && <Badge variant="outline" className="bg-orange-50">Minority Owned</Badge>}
                  {(company as any).isDisabilityOwned && <Badge variant="outline" className="bg-amber-50">Disability Owned</Badge>}
                  {(company as any).isDbsChecked && <Badge variant="outline" className="bg-gray-50">DBS Checked</Badge>}
                  {(company as any).isIso14001 && <Badge variant="outline" className="bg-teal-50">ISO 14001</Badge>}
                  {(company as any).isSocialValueBusiness && <Badge variant="outline" className="bg-indigo-50">Social Value</Badge>}
                  {(company as any).isBCorpCertified && <Badge variant="outline" className="bg-cyan-50">B Corp Certified</Badge>}
                  {(company as any).isLivingWageEmployer && <Badge variant="outline" className="bg-lime-50">Living Wage Employer</Badge>}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
      
      <div className="w-full space-y-3">
        {/* Main Organization Info Card */}
        <Card className="w-full mb-3">
          <CardHeader className="flex flex-row items-center justify-between py-1 px-4">
            <div>
              <CardTitle className="flex items-center text-base mb-0">
                <Building2 className="mr-2 h-5 w-5" />
                <span>Add your Organisation Information</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Enter the key information about your organisation here. This helps our AI tools give you the best results.
              </CardDescription>
            </div>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => setExpandOrgInfo(!expandOrgInfo)}
              type="button"
              className="h-7 w-7"
            >
              {expandOrgInfo ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </Button>
          </CardHeader>
          <CardContent className="p-4">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
                {expandOrgInfo && (
                  <div className="space-y-4">
                    {/* Organization Logo */}
                    <div className="flex items-center space-x-3 mb-2">
                      <Avatar className="h-12 w-12 flex-shrink-0">
                        <AvatarImage src={logoPreview || company?.logo || ""} alt={company?.name || "Organisation Logo"} />
                        <AvatarFallback className="text-base">
                          {company?.name?.substring(0, 2).toUpperCase() || "ORG"}
                        </AvatarFallback>
                      </Avatar>
                      
                      {canEdit && (
                        <Button 
                          type="button" 
                          variant="outline" 
                          size="sm" 
                          className="h-8 text-xs"
                          onClick={() => document.getElementById('logo-upload')?.click()}
                        >
                          <Upload className="mr-1 h-3 w-3" />
                          {company?.logo ? "Change Logo" : "Upload Logo"}
                          <input
                            id="logo-upload"
                            type="file"
                            className="hidden"
                            accept=".jpg,.jpeg,.png,.webp"
                            onChange={handleLogoChange}
                            disabled={!canEdit}
                          />
                        </Button>
                      )}
                    </div>
                    
                    {/* Two-column grid layout for form fields */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-3">
                      {/* Organization Name */}
                      <FormField
                        control={form.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem className="space-y-1">
                            <FormLabel className="text-xs">Organization Name</FormLabel>
                            <FormControl>
                              <Input 
                                className="h-8 text-sm" 
                                placeholder="Your organization name" 
                                {...field} 
                                disabled={!canEdit} 
                              />
                            </FormControl>
                            <FormMessage className="text-xs" />
                          </FormItem>
                        )}
                      />
                      
                      {/* Organization Type */}
                      <FormField
                        control={form.control}
                        name="organizationType"
                        render={({ field }) => (
                          <FormItem className="space-y-1">
                            <FormLabel className="text-xs">Organization Type</FormLabel>
                            <Select
                              disabled={!canEdit}
                              onValueChange={field.onChange}
                              value={field.value}
                              defaultValue={field.value}
                            >
                              <FormControl>
                                <SelectTrigger className="h-8 text-sm">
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
                            <FormMessage className="text-xs" />
                          </FormItem>
                        )}
                      />
                      
                      {/* Industry */}
                      <FormField
                        control={form.control}
                        name="industry"
                        render={({ field }) => (
                          <FormItem className="space-y-1">
                            <FormLabel className="text-xs">Industry</FormLabel>
                            <FormControl>
                              <Input 
                                className="h-8 text-sm" 
                                placeholder="e.g. Construction, Technology" 
                                {...field} 
                                disabled={!canEdit} 
                              />
                            </FormControl>
                            <FormMessage className="text-xs" />
                          </FormItem>
                        )}
                      />
                      
                      {/* Website */}
                      <FormField
                        control={form.control}
                        name="website"
                        render={({ field }) => (
                          <FormItem className="space-y-1">
                            <FormLabel className="text-xs">Website</FormLabel>
                            <FormControl>
                              <Input 
                                className="h-8 text-sm" 
                                placeholder="https://yourcompany.com" 
                                {...field} 
                                disabled={!canEdit} 
                              />
                            </FormControl>
                            <FormMessage className="text-xs" />
                          </FormItem>
                        )}
                      />
                      
                      {/* Phone Number */}
                      <FormField
                        control={form.control}
                        name="phone"
                        render={({ field }) => (
                          <FormItem className="space-y-1">
                            <FormLabel className="text-xs">Phone Number</FormLabel>
                            <FormControl>
                              <Input 
                                className="h-8 text-sm" 
                                placeholder="+1 (555) 123-4567" 
                                {...field} 
                                disabled={!canEdit} 
                              />
                            </FormControl>
                            <FormMessage className="text-xs" />
                          </FormItem>
                        )}
                      />
                      
                      {/* Company Number */}
                      <FormField
                        control={form.control}
                        name="companyNumber"
                        render={({ field }) => (
                          <FormItem className="space-y-1">
                            <FormLabel className="text-xs">Company Number</FormLabel>
                            <FormControl>
                              <Input 
                                className="h-8 text-sm" 
                                placeholder="e.g. 12345678" 
                                {...field} 
                                value={field.value || ""}
                                disabled={!canEdit} 
                              />
                            </FormControl>
                            <FormMessage className="text-xs" />
                          </FormItem>
                        )}
                      />
                    </div>
                    
                    {/* Organization Description - Full width */}
                    <FormField
                      control={form.control}
                      name="description"
                      render={({ field }) => (
                        <FormItem className="space-y-1">
                          <FormLabel className="text-xs">Description</FormLabel>
                          <FormControl>
                            <Textarea 
                              className="text-sm min-h-[80px]"
                              placeholder="Brief description of your organization" 
                              {...field} 
                              disabled={!canEdit} 
                            />
                          </FormControl>
                          <FormMessage className="text-xs" />
                        </FormItem>
                      )}
                    />
                    
                    {/* Address Fields Section */}
                    <div className="mt-6 pt-4 border-t border-gray-100">
                      <h3 className="font-medium text-sm mb-3">Address Information</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-3">
                        {/* Street Address */}
                        <FormField
                          control={form.control}
                          name="address"
                          render={({ field }) => (
                            <FormItem className="space-y-1">
                              <FormLabel className="text-xs">Street Address</FormLabel>
                              <FormControl>
                                <Input 
                                  className="h-8 text-sm"
                                  placeholder="123 Business St." 
                                  {...field} 
                                  disabled={!canEdit} 
                                />
                              </FormControl>
                              <FormMessage className="text-xs" />
                            </FormItem>
                          )}
                        />
                        
                        {/* City */}
                        <FormField
                          control={form.control}
                          name="city"
                          render={({ field }) => (
                            <FormItem className="space-y-1">
                              <FormLabel className="text-xs">City</FormLabel>
                              <FormControl>
                                <Input 
                                  className="h-8 text-sm"
                                  placeholder="City" 
                                  {...field} 
                                  disabled={!canEdit} 
                                />
                              </FormControl>
                              <FormMessage className="text-xs" />
                            </FormItem>
                          )}
                        />
                        
                        {/* State/Province */}
                        <FormField
                          control={form.control}
                          name="state"
                          render={({ field }) => (
                            <FormItem className="space-y-1">
                              <FormLabel className="text-xs">State/Province</FormLabel>
                              <FormControl>
                                <Input 
                                  className="h-8 text-sm"
                                  placeholder="State or Province" 
                                  {...field} 
                                  disabled={!canEdit} 
                                />
                              </FormControl>
                              <FormMessage className="text-xs" />
                            </FormItem>
                          )}
                        />
                        
                        {/* Postal Code */}
                        <FormField
                          control={form.control}
                          name="zipCode"
                          render={({ field }) => (
                            <FormItem className="space-y-1">
                              <FormLabel className="text-xs">Postal/ZIP Code</FormLabel>
                              <FormControl>
                                <Input 
                                  className="h-8 text-sm"
                                  placeholder="Postal Code" 
                                  {...field} 
                                  disabled={!canEdit} 
                                />
                              </FormControl>
                              <FormMessage className="text-xs" />
                            </FormItem>
                          )}
                        />
                        
                        {/* Country */}
                        <FormField
                          control={form.control}
                          name="country"
                          render={({ field }) => (
                            <FormItem className="space-y-1">
                              <FormLabel className="text-xs">Country</FormLabel>
                              <FormControl>
                                <Input 
                                  className="h-8 text-sm"
                                  placeholder="Country" 
                                  {...field} 
                                  disabled={!canEdit} 
                                />
                              </FormControl>
                              <FormMessage className="text-xs" />
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>
                  </div>
                )}
                
                {/* Save Button */}
                {expandOrgInfo && canEdit && (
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
        
        {/* Social Media Card */}
        <Card className="w-full mb-3">
          <CardHeader className="flex flex-row items-center justify-between py-1 px-4">
            <div>
              <CardTitle className="flex items-center text-base mb-0">
                <Globe className="mr-2 h-5 w-5" />
                <span>Add your Social Media Profiles</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Your social media profiles help your business be discoverable, and help your Buybill AI agents with contextual information for your organisation
              </CardDescription>
            </div>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => setExpandSocialMedia(!expandSocialMedia)}
              type="button"
              className="h-7 w-7"
            >
              {expandSocialMedia ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </Button>
          </CardHeader>
          <CardContent className="p-4">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
                {expandSocialMedia && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-3">
                    {/* LinkedIn */}
                    <FormField
                      control={form.control}
                      name="linkedin"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center">
                            <Linkedin className="mr-2 h-4 w-4" />
                            LinkedIn
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="https://linkedin.com/company/yourcompany" {...field} disabled={!canEdit} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    {/* Twitter/X */}
                    <FormField
                      control={form.control}
                      name="twitter"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center">
                            <Twitter className="mr-2 h-4 w-4" />
                            Twitter (X)
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="https://twitter.com/yourcompany" {...field} disabled={!canEdit} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    {/* Facebook */}
                    <FormField
                      control={form.control}
                      name="facebook"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center">
                            <Facebook className="mr-2 h-4 w-4" />
                            Facebook
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="https://facebook.com/yourcompany" {...field} disabled={!canEdit} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    {/* Instagram */}
                    <FormField
                      control={form.control}
                      name="instagram"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center">
                            <Instagram className="mr-2 h-4 w-4" />
                            Instagram
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="https://instagram.com/yourcompany" {...field} disabled={!canEdit} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    {/* TikTok */}
                    <FormField
                      control={form.control}
                      name="tiktok"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center">
                            <SiTiktok className="mr-2 h-4 w-4" />
                            TikTok
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="https://tiktok.com/@yourcompany" {...field} disabled={!canEdit} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    {/* YouTube */}
                    <FormField
                      control={form.control}
                      name="youtube"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center">
                            <YoutubeIcon className="mr-2 h-4 w-4" />
                            YouTube
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="https://youtube.com/@yourcompany" {...field} value={field.value || ""} disabled={!canEdit} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}
                
                {/* Save Button */}
                {expandSocialMedia && canEdit && (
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
        <div className="w-full space-y-3">
          
          {/* Directors Card */}
          <Card className="w-full mb-3">
            <CardHeader className="flex flex-row items-center justify-between py-1 px-4">
              <div>
                <CardTitle className="flex items-center text-base mb-0">
                  <Users className="mr-2 h-5 w-5" />
                  <span>Add your Organisation Directors</span>
                </CardTitle>
                <CardDescription className="text-xs">
                  Your Organisation Director details are important for your business credibility
                </CardDescription>
              </div>
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => setExpandDirectors(!expandDirectors)}
                type="button"
                className="h-7 w-7"
              >
                {expandDirectors ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </Button>
            </CardHeader>
            
            {expandDirectors && (
              <CardContent className="p-4">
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
                        
                        <FormField
                          control={form.control}
                          name={`directors.${index}.position`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Position</FormLabel>
                              <FormControl>
                                <Input placeholder="CEO, CFO, Director, etc." {...field} disabled={!canEdit} />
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
            )}
            
            {/* No content shown when directors section is collapsed */}
          </Card>

          {/* ESG Criteria Card */}
          <Card className="w-full mb-6">
            <CardHeader className="flex flex-row items-center justify-between py-3 px-4">
              <div>
                <CardTitle className="flex items-center text-base mb-1">
                  <Leaf className="mr-2 h-5 w-5" />
                  <span>Add your Environmental, Social and Governance details</span>
                </CardTitle>
                <CardDescription className="text-xs">
                  Select your key ESG information to help your organisation stand out
                </CardDescription>
              </div>
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => setExpandESG(!expandESG)}
                type="button"
                className="h-7 w-7"
              >
                {expandESG ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </Button>
            </CardHeader>
            {expandESG && (
              <CardContent className="p-4">
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="isCarbonNeutral"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md p-2">
                            <FormControl>
                              <Checkbox
                                checked={!!field.value}
                                onCheckedChange={field.onChange}
                                disabled={!canEdit}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel>Carbon Neutral</FormLabel>
                              <FormDescription>
                                Organization has achieved carbon neutrality
                              </FormDescription>
                            </div>
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="isFemaleOwned"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md p-2">
                            <FormControl>
                              <Checkbox
                                checked={!!field.value}
                                onCheckedChange={field.onChange}
                                disabled={!canEdit}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel>Female Owned Enterprise</FormLabel>
                              <FormDescription>
                                At least 51% owned by women
                              </FormDescription>
                            </div>
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="isMinorityOwned"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md p-2">
                            <FormControl>
                              <Checkbox
                                checked={!!field.value}
                                onCheckedChange={field.onChange}
                                disabled={!canEdit}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel>Minority Owned Enterprise</FormLabel>
                              <FormDescription>
                                At least 51% owned by ethnic minorities
                              </FormDescription>
                            </div>
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="isVeteranOwned"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md p-2">
                            <FormControl>
                              <Checkbox
                                checked={!!field.value}
                                onCheckedChange={field.onChange}
                                disabled={!canEdit}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel>Veteran Owned Enterprise</FormLabel>
                              <FormDescription>
                                At least 51% owned by veterans
                              </FormDescription>
                            </div>
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="isDisabilityOwned"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md p-2">
                            <FormControl>
                              <Checkbox
                                checked={!!field.value}
                                onCheckedChange={field.onChange}
                                disabled={!canEdit}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel>Disability Owned Enterprise</FormLabel>
                              <FormDescription>
                                At least 51% owned by people with disabilities
                              </FormDescription>
                            </div>
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="isLGBTOwned"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md p-2">
                            <FormControl>
                              <Checkbox
                                checked={!!field.value}
                                onCheckedChange={field.onChange}
                                disabled={!canEdit}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel>LGBT Owned Business</FormLabel>
                              <FormDescription>
                                At least 51% owned by LGBT individuals
                              </FormDescription>
                            </div>
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="isSmallBusiness"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md p-2">
                            <FormControl>
                              <Checkbox
                                checked={!!field.value}
                                onCheckedChange={field.onChange}
                                disabled={!canEdit}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel>Small Business</FormLabel>
                              <FormDescription>
                                Qualifies as a small business under local regulations
                              </FormDescription>
                            </div>
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="isDbsChecked"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md p-2">
                            <FormControl>
                              <Checkbox
                                checked={!!field.value}
                                onCheckedChange={field.onChange}
                                disabled={!canEdit}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel>DBS Checked</FormLabel>
                              <FormDescription>
                                Staff have completed Disclosure and Barring Service checks
                              </FormDescription>
                            </div>
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="isBCorpCertified"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md p-2">
                            <FormControl>
                              <Checkbox
                                checked={!!field.value}
                                onCheckedChange={field.onChange}
                                disabled={!canEdit}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel>B Corp Certified</FormLabel>
                              <FormDescription>
                                Certified as meeting B Corporation standards
                              </FormDescription>
                            </div>
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="isLivingWageEmployer"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md p-2">
                            <FormControl>
                              <Checkbox
                                checked={!!field.value}
                                onCheckedChange={field.onChange}
                                disabled={!canEdit}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel>Living Wage Employer</FormLabel>
                              <FormDescription>
                                Committed to paying employees a living wage
                              </FormDescription>
                            </div>
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="isSocialValueBusiness"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md p-2">
                            <FormControl>
                              <Checkbox
                                checked={!!field.value}
                                onCheckedChange={field.onChange}
                                disabled={!canEdit}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel>Social Value Business</FormLabel>
                              <FormDescription>
                                Business directly contributes to social value initiatives
                              </FormDescription>
                            </div>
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
            )}
          </Card>
          
          {/* Organisation Image Gallery */}
          <Card className="w-full mb-6">
            <CardHeader className="flex flex-row items-center justify-between py-3 px-4">
              <div>
                <CardTitle className="flex items-center text-base mb-1">
                  <ImageIcon className="mr-2 h-5 w-5" />
                  <span>Add your Organisation Images to your Gallery</span>
                </CardTitle>
                <CardDescription className="text-xs">
                  Add key images to help customers understand what your organisation is about. These images will be visible in your Buybill public profile
                </CardDescription>
              </div>
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => setExpandImageGallery(!expandImageGallery)}
                type="button"
                className="h-7 w-7"
              >
                {expandImageGallery ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </Button>
            </CardHeader>
            {expandImageGallery && (
              <CardContent className="p-4">
                <Tabs defaultValue="gallery" className="w-full">
                  <TabsList className="mb-4">
                    <TabsTrigger value="gallery">Image Gallery</TabsTrigger>
                    {canEdit && <TabsTrigger value="upload">Upload Images</TabsTrigger>}
                  </TabsList>
                  <TabsContent value="gallery">
                    <ImageGallery companyId={user?.companyId || 0} />
                  </TabsContent>
                  {canEdit && (
                    <TabsContent value="upload">
                      <CompanyImageForm 
                        onSuccess={() => {}} 
                        maxImages={10}
                        currentCount={0}
                      />
                    </TabsContent>
                  )}
                </Tabs>
              </CardContent>
            )}
          </Card>
          
          {/* SIC Codes Card - Moved to bottom */}
          <Card className="w-full mb-6">
            <CardHeader className="flex flex-row items-center justify-between py-3 px-4">
              <div>
                <CardTitle className="flex items-center text-base mb-1">
                  <FileCode className="mr-2 h-5 w-5" />
                  <span>Add your SIC Codes</span>
                </CardTitle>
                <CardDescription className="text-xs">
                  Standard Industrial Classification codes help define your business activities
                </CardDescription>
              </div>
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => setExpandSicCodes(!expandSicCodes)}
                type="button"
                className="h-7 w-7"
              >
                {expandSicCodes ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </Button>
            </CardHeader>
            <CardContent className="p-4">
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  {expandSicCodes && (
                    <>
                      {/* Alert message for UK companies */}
                      {canEdit && form.watch("country") && 
                        ["United Kingdom", "England", "Scotland", "Wales", "Northern Ireland"].includes(form.watch("country")) && 
                        form.watch("companyNumber") && (
                        <Alert className="mb-4">
                          <AlertCircle className="h-4 w-4" />
                          <AlertTitle>UK Company Detected</AlertTitle>
                          <AlertDescription>
                            SIC codes can be automatically retrieved from Companies House.
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="mt-2 w-full"
                              onClick={fetchSicCodesFromCompaniesHouse}
                              disabled={fetchingSicCodes}
                            >
                              {fetchingSicCodes ? (
                                <>
                                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                  Fetching...
                                </>
                              ) : (
                                "Fetch SIC Codes"
                              )}
                            </Button>
                          </AlertDescription>
                        </Alert>
                      )}
                      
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
                    </>
                  )}
                  
                  {/* Save Button */}
                  {expandSicCodes && canEdit && (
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