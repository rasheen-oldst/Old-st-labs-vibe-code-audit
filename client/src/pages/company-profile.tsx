import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { z } from "zod";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useOrganizations } from "@/hooks/use-organizations";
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
import { ProfileProgressBar } from "@/components/company-profile/progress-bar";
import { FieldTooltip } from "@/components/company-profile/field-tooltip";
import { SectionHeader } from "@/components/company-profile/section-header";
import { useCompanyImagesCount } from "@/hooks/use-company-images-count";
import { getTooltipText } from "@/components/company-profile/profile-helpers";

// Countries list for dropdown
const COUNTRIES = [
  "Afghanistan", "Albania", "Algeria", "Andorra", "Angola", "Antigua and Barbuda", "Argentina", "Armenia",
  "Australia", "Austria", "Azerbaijan", "Bahamas", "Bahrain", "Bangladesh", "Barbados", "Belarus",
  "Belgium", "Belize", "Benin", "Bhutan", "Bolivia", "Bosnia and Herzegovina", "Botswana", "Brazil",
  "Brunei", "Bulgaria", "Burkina Faso", "Burundi", "Cabo Verde", "Cambodia", "Cameroon", "Canada",
  "Central African Republic", "Chad", "Chile", "China", "Colombia", "Comoros", "Congo", "Costa Rica",
  "Croatia", "Cuba", "Cyprus", "Czech Republic", "Democratic Republic of the Congo", "Denmark",
  "Djibouti", "Dominica", "Dominican Republic", "East Timor", "Ecuador", "Egypt", "El Salvador",
  "Equatorial Guinea", "Eritrea", "Estonia", "Eswatini", "Ethiopia", "Fiji", "Finland", "France",
  "Gabon", "Gambia", "Georgia", "Germany", "Ghana", "Greece", "Grenada", "Guatemala", "Guinea",
  "Guinea-Bissau", "Guyana", "Haiti", "Honduras", "Hungary", "Iceland", "India", "Indonesia",
  "Iran", "Iraq", "Ireland", "Israel", "Italy", "Jamaica", "Japan", "Jordan", "Kazakhstan",
  "Kenya", "Kiribati", "Kuwait", "Kyrgyzstan", "Laos", "Latvia", "Lebanon", "Lesotho", "Liberia",
  "Libya", "Liechtenstein", "Lithuania", "Luxembourg", "Madagascar", "Malawi", "Malaysia", "Maldives",
  "Mali", "Malta", "Marshall Islands", "Mauritania", "Mauritius", "Mexico", "Micronesia", "Moldova",
  "Monaco", "Mongolia", "Montenegro", "Morocco", "Mozambique", "Myanmar", "Namibia", "Nauru",
  "Nepal", "Netherlands", "New Zealand", "Nicaragua", "Niger", "Nigeria", "North Korea", "North Macedonia",
  "Norway", "Oman", "Pakistan", "Palau", "Panama", "Papua New Guinea", "Paraguay", "Peru",
  "Philippines", "Poland", "Portugal", "Qatar", "Romania", "Russia", "Rwanda", "Saint Kitts and Nevis",
  "Saint Lucia", "Saint Vincent and the Grenadines", "Samoa", "San Marino", "Sao Tome and Principe",
  "Saudi Arabia", "Senegal", "Serbia", "Seychelles", "Sierra Leone", "Singapore", "Slovakia",
  "Slovenia", "Solomon Islands", "Somalia", "South Africa", "South Korea", "South Sudan", "Spain",
  "Sri Lanka", "Sudan", "Suriname", "Sweden", "Switzerland", "Syria", "Taiwan", "Tajikistan",
  "Tanzania", "Thailand", "Togo", "Tonga", "Trinidad and Tobago", "Tunisia", "Turkey", "Turkmenistan",
  "Tuvalu", "Uganda", "Ukraine", "United Arab Emirates", "United Kingdom", "United States", "Uruguay",
  "Uzbekistan", "Vanuatu", "Vatican City", "Venezuela", "Vietnam", "Yemen", "Zambia", "Zimbabwe"
];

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
  const { currentOrgId, currentOrganization } = useOrganizations();
  const { toast } = useToast();
  
  // Fetch company details for current organization
  const { data: company, isLoading, refetch } = useQuery<Company>({
    queryKey: ['/api/companies', currentOrgId],
    queryFn: async () => {
      if (!currentOrgId) throw new Error('No organization selected');
      const res = await fetch(`/api/companies/${currentOrgId}`);
      if (!res.ok) {
        throw new Error('Failed to fetch organization data');
      }
      return res.json();
    },
    enabled: !!currentOrgId,
    staleTime: 0, // Always treat data as stale to ensure fresh data
  });
  
  // Get company image count
  const imageCount = useCompanyImagesCount(company?.id);
  
  // Mutation to update company if uniqueId is missing
  const updateCompanyIdMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("PUT", `/api/companies/${currentOrgId}`, { name: company?.name });
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/companies', currentOrgId] });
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
  
  // Logo preview state
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  
  // Section expansion states
  const [expandOrgInfo, setExpandOrgInfo] = useState<boolean>(false);
  const [expandSocialMedia, setExpandSocialMedia] = useState<boolean>(false);
  const [expandSicCodes, setExpandSicCodes] = useState<boolean>(false);
  const [expandDirectors, setExpandDirectors] = useState<boolean>(false);
  const [expandESG, setExpandESG] = useState<boolean>(false);
  const [expandImageGallery, setExpandImageGallery] = useState<boolean>(false);
  
  // Companies House SIC code fetching
  const [fetchingSicCodes, setFetchingSicCodes] = useState<boolean>(false);
  
  // Share link state and handlers
  const [showShareLink, setShowShareLink] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  
  // Check if user has permission to edit
  const canEdit = currentOrganization?.role === "administrator" || currentOrganization?.role === "user";
  
  // Function to fetch SIC codes from Companies House
  const fetchSicCodesFromCompaniesHouse = useCallback(async (showMessages = true) => {
    try {
      // Get the company number from the form
      const companyNumber = form.getValues("companyNumber");
      
      if (!companyNumber) {
        if (showMessages) {
          toast({
            title: "Company Number Required",
            description: "Please enter a valid UK company registration number first.",
            variant: "destructive",
          });
        }
        return;
      }
      
      setFetchingSicCodes(true);
      
      // Clean the company number (remove any spaces or special characters)
      const cleanCompanyNumber = companyNumber.replace(/[^0-9a-zA-Z]/g, "");
      
      // Call our Companies House API endpoint
      const response = await fetch(`/api/companies-house/${cleanCompanyNumber}`);
      
      if (!response.ok) {
        if (showMessages) {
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
        }
        return;
      }
      
      const data = await response.json();
      
      // If no SIC codes returned
      if (!data.sicCodes || data.sicCodes.length === 0) {
        if (showMessages) {
          toast({
            title: "No SIC Codes Found",
            description: "This company has no SIC codes registered with Companies House.",
            variant: "destructive",
          });
        }
        return;
      }
      
      // Update the form with the new SIC codes
      form.setValue("sicCodes", data.sicCodes);
      
      if (showMessages) {
        toast({
          title: "SIC Codes Retrieved",
          description: `Successfully fetched ${data.sicCodes.length} SIC code(s) for ${data.companyName}.`,
        });
      }
    } catch (error) {
      console.error("Error fetching SIC codes:", error);
      if (showMessages) {
        toast({
          title: "Error",
          description: "An unexpected error occurred while fetching SIC codes.",
          variant: "destructive",
        });
      }
    } finally {
      setFetchingSicCodes(false);
    }
  }, [form, toast]);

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
        fetchSicCodesFromCompaniesHouse(false); // Don't show messages for automatic fetch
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
      
      const res = await apiRequest("PUT", `/api/companies/${currentOrgId}`, dataToSend);
      return await res.json();
    },
    onSuccess: (updatedData) => {
      // Invalidate all company queries to refresh the logo in the header
      queryClient.invalidateQueries({ queryKey: ['/api/companies', currentOrgId] });
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      
      // Explicitly refetch to ensure we have the latest data
      refetch();
      
      // Collapse the form sections after successful update
      setExpandOrgInfo(false);
      setExpandSocialMedia(false);
      setExpandSicCodes(false);
      setExpandDirectors(false);
      setExpandESG(false);
      setExpandImageGallery(false);
      
      // Check if form has logoFile set or if the logo is different from current company logo
      const formData = form.getValues();
      const logoWasUpdated = formData.logoFile !== undefined || formData.logo !== company?.logo;
      
      toast({
        title: "Organisation profile updated",
        description: logoWasUpdated 
          ? "Your organisation information and logo have been successfully updated."
          : "Your organisation information has been successfully updated.",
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
  
  // Image count already defined above
  
  return (
    <div className="w-full space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-neutral-800 mb-1">Organisation Profile</h2>
        <p className="text-neutral-500">View and manage your organisation details</p>
      </div>
      
      {/* Profile Completion Progress Bar */}
      {company && (
        <ProfileProgressBar company={company} imageCount={imageCount} />
      )}
      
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
            
            {/* SIC Codes (show if available) */}
            {Array.isArray(company.sicCodes) && company.sicCodes.length > 0 && (
              <div className="mt-6">
                <h4 className="text-sm font-medium text-neutral-500">SIC Codes</h4>
                <div className="mt-2 flex flex-wrap gap-2">
                  {company.sicCodes.map((code, idx) => (
                    <Badge key={idx} variant="outline" className="flex items-center gap-1 py-1">
                      <FileCode className="h-3 w-3 text-muted-foreground" />
                      <span>{code}</span>
                    </Badge>
                  ))}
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
                  {(company as any).isDbsChecked && <Badge variant="outline" className="bg-cyan-50">DBS Checked</Badge>}
                  {(company as any).isIso14001 && <Badge variant="outline" className="bg-emerald-50">ISO 14001 Certified</Badge>}
                  {(company as any).isSocialValueBusiness && <Badge variant="outline" className="bg-indigo-50">Social Value Enterprise</Badge>}
                  {(company as any).isBCorpCertified && <Badge variant="outline" className="bg-violet-50">B Corp Certified</Badge>}
                  {(company as any).isLivingWageEmployer && <Badge variant="outline" className="bg-rose-50">Living Wage Employer</Badge>}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
      
      {/* Editable Organisation Profile Form */}
      {canEdit && (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Organisation Information Section */}
            <Card>
              <CardHeader className="cursor-pointer py-3 px-4" onClick={() => setExpandOrgInfo(!expandOrgInfo)}>
                <div className="flex justify-between items-center">
                  <CardTitle className="flex items-center gap-2">
                    <Building2 className="h-5 w-5" />
                    <div className="flex-1">
                      <SectionHeader 
                        title="Add your Organisation Information" 
                        tooltipText={getTooltipText("organizationInfo")} 
                        className="mb-0"
                      />
                    </div>
                  </CardTitle>
                  <Button variant="ghost" size="icon" type="button" className="h-8 w-8">
                    {expandOrgInfo ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </Button>
                </div>
                <CardDescription className="text-sm mt-1">
                  Enter your organisation's key information. Complete this section to help customers find and verify your business.
                </CardDescription>
              </CardHeader>
              
              {expandOrgInfo && (
                <CardContent className="space-y-4">
                    {/* Organisation Name */}
                    <FormField
                      control={form.control}
                      name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Organisation Name</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. Acme Corporation" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  {/* Organisation Type */}
                  <FormField
                    control={form.control}
                    name="organizationType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Organisation Type</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value || ""}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select organisation type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="Limited Company">Limited Company</SelectItem>
                            <SelectItem value="Sole trader">Sole Trader</SelectItem>
                            <SelectItem value="Partnership">Partnership</SelectItem>
                            <SelectItem value="LLP">Limited Liability Partnership (LLP)</SelectItem>
                            <SelectItem value="Charity">Charity or Non-profit</SelectItem>
                            <SelectItem value="Public Limited Company">Public Limited Company (PLC)</SelectItem>
                            <SelectItem value="Government">Government Organisation</SelectItem>
                            <SelectItem value="Educational">Educational Institution</SelectItem>
                            <SelectItem value="Other">Other</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  {/* Company Registration Number (only for corporate entities) */}
                  {(organizationType === "Limited Company" || 
                   organizationType === "LLP" || 
                   organizationType === "Public Limited Company") && (
                    <FormField
                      control={form.control}
                      name="companyNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Company Registration Number</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. 12345678" {...field} />
                          </FormControl>
                          <FormDescription>
                            For UK companies, enter your Companies House registration number
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                  
                  {/* Industry */}
                  <FormField
                    control={form.control}
                    name="industry"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Industry</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value || ""}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select industry" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="Agriculture">Agriculture & Farming</SelectItem>
                            <SelectItem value="Construction">Construction & Engineering</SelectItem>
                            <SelectItem value="Education">Education</SelectItem>
                            <SelectItem value="Energy">Energy & Utilities</SelectItem>
                            <SelectItem value="Financial Services">Financial Services</SelectItem>
                            <SelectItem value="Food & Beverage">Food & Beverage</SelectItem>
                            <SelectItem value="Healthcare">Healthcare & Pharmaceuticals</SelectItem>
                            <SelectItem value="Hospitality">Hospitality & Tourism</SelectItem>
                            <SelectItem value="IT">Information Technology</SelectItem>
                            <SelectItem value="Legal Services">Legal Services</SelectItem>
                            <SelectItem value="Manufacturing">Manufacturing</SelectItem>
                            <SelectItem value="Media">Media & Entertainment</SelectItem>
                            <SelectItem value="Professional Services">Professional Services</SelectItem>
                            <SelectItem value="Real Estate">Real Estate</SelectItem>
                            <SelectItem value="Retail">Retail & Consumer Goods</SelectItem>
                            <SelectItem value="Software development">Software Development</SelectItem>
                            <SelectItem value="Telecommunications">Telecommunications</SelectItem>
                            <SelectItem value="Transportation">Transportation & Logistics</SelectItem>
                            <SelectItem value="Other">Other</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  {/* Description */}
                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Organisation Description</FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="Describe your organisation..."
                            className="min-h-[120px]"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          This will appear on your public profile
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  {/* Contact Information */}
                  <div>
                    <h3 className="text-md font-medium mb-4">Contact Information</h3>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {/* Website */}
                      <FormField
                        control={form.control}
                        name="website"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Website</FormLabel>
                            <FormControl>
                              <div className="flex">
                                <Globe className="h-4 w-4 mt-3 mr-2 text-muted-foreground" />
                                <Input placeholder="e.g. https://www.example.com" {...field} />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      {/* Phone */}
                      <FormField
                        control={form.control}
                        name="phone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Phone</FormLabel>
                            <FormControl>
                              <div className="flex">
                                <Phone className="h-4 w-4 mt-3 mr-2 text-muted-foreground" />
                                <Input placeholder="e.g. +44 123 456 7890" {...field} />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                  
                  {/* Address Information */}
                  <div>
                    <h3 className="text-md font-medium mb-4">Address</h3>
                    <div className="space-y-4">
                      {/* Street Address */}
                      <FormField
                        control={form.control}
                        name="address"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Street Address</FormLabel>
                            <FormControl>
                              <div className="flex">
                                <MapPin className="h-4 w-4 mt-3 mr-2 text-muted-foreground" />
                                <Input placeholder="e.g. 123 Business Street" {...field} />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                        {/* City */}
                        <FormField
                          control={form.control}
                          name="city"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>City</FormLabel>
                              <FormControl>
                                <Input placeholder="e.g. London" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        
                        {/* State/Province/County */}
                        <FormField
                          control={form.control}
                          name="state"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>County/State</FormLabel>
                              <FormControl>
                                <Input placeholder="e.g. Greater London" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        
                        {/* Postal/Zip Code */}
                        <FormField
                          control={form.control}
                          name="zipCode"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Postal/Zip Code</FormLabel>
                              <FormControl>
                                <Input placeholder="e.g. EC1A 1AA" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        
                        {/* Country */}
                        <FormField
                          control={form.control}
                          name="country"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Country</FormLabel>
                              <Select 
                                onValueChange={field.onChange} 
                                defaultValue={field.value || ""}
                              >
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select country" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {COUNTRIES.map((country) => (
                                    <SelectItem key={country} value={country}>
                                      {country}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>
                  </div>
                  
                  {/* Organisation Logo */}
                  <div>
                    <h3 className="text-md font-medium mb-4">Organisation Logo</h3>
                    <div className="flex items-center gap-4">
                      <Avatar className="h-20 w-20">
                        <AvatarImage src={logoPreview || company?.logo || ""} alt="Logo Preview" />
                        <AvatarFallback className="text-xl">
                          {company?.name?.substring(0, 2).toUpperCase() || "ORG"}
                        </AvatarFallback>
                      </Avatar>
                      
                      <div className="space-y-2">
                        <FormLabel htmlFor="logo-upload" className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-secondary text-secondary-foreground rounded-md hover:bg-secondary/80">
                          <Upload className="h-4 w-4" />
                          Upload Logo
                        </FormLabel>
                        <input 
                          id="logo-upload"
                          type="file"
                          accept="image/jpeg,image/png,image/jpg,image/webp"
                          className="hidden"
                          onChange={handleLogoChange}
                        />
                        <FormDescription>
                          Upload a square image, max 5MB (JPG, PNG, WEBP)
                        </FormDescription>
                      </div>
                    </div>
                  </div>

                  {/* Save Button */}
                  {canEdit && (
                    <div className="flex justify-end mt-4">
                      <Button
                        type="button"
                        onClick={() => onSubmit(form.getValues())}
                        disabled={updateCompany.isPending}
                      >
                        {updateCompany.isPending ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving...
                          </>
                        ) : (
                          <>
                            <Save className="h-4 w-4 mr-2" /> Save
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </CardContent>
              )}
            </Card>
            
            {/* Directors Section - moved directly below Organization Information */}
            <Card>
              <CardHeader className="cursor-pointer py-3 px-4" onClick={() => setExpandDirectors(!expandDirectors)}>
                <div className="flex justify-between items-center">
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    <div className="flex-1">
                      <SectionHeader 
                        title="Add your Leadership Team" 
                        tooltipText={getTooltipText("leadership")} 
                        className="mb-0"
                      />
                    </div>
                  </CardTitle>
                  <Button variant="ghost" size="icon" type="button" className="h-8 w-8">
                    {expandDirectors ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </Button>
                </div>
                <CardDescription className="text-sm mt-1">
                  Add your key team members to build trust with potential partners and customers
                </CardDescription>
              </CardHeader>
              
              {expandDirectors && (
                <CardContent className="space-y-4">
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={addDirector}
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Add Director
                    </Button>
                  </div>
                  
                  {(form.getValues("directors") || []).map((director, index) => (
                    <div key={index} className="border rounded-lg p-4 space-y-3">
                      <div className="flex justify-between items-center">
                        <h4 className="font-medium">Director {index + 1}</h4>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeDirector(index)}
                        >
                          <Trash2 className="h-4 w-4 text-muted-foreground" />
                        </Button>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {/* Name */}
                        <FormField
                          control={form.control}
                          name={`directors.${index}.name`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Name</FormLabel>
                              <FormControl>
                                <Input placeholder="Director's full name" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        
                        {/* Position */}
                        <FormField
                          control={form.control}
                          name={`directors.${index}.position`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Position</FormLabel>
                              <FormControl>
                                <Input placeholder="e.g. CEO, CFO" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        
                        {/* Email */}
                        <FormField
                          control={form.control}
                          name={`directors.${index}.email`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Email</FormLabel>
                              <FormControl>
                                <Input placeholder="Contact email" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>
                  ))}

                  {/* Save Button */}
                  {canEdit && (
                    <div className="flex justify-end mt-4">
                      <Button
                        type="button"
                        onClick={() => onSubmit(form.getValues())}
                        disabled={updateCompany.isPending}
                      >
                        {updateCompany.isPending ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving...
                          </>
                        ) : (
                          <>
                            <Save className="h-4 w-4 mr-2" /> Save
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </CardContent>
              )}
            </Card>
            
            {/* Social Media Section */}
            <Card>
              <CardHeader className="cursor-pointer py-3 px-4" onClick={() => setExpandSocialMedia(!expandSocialMedia)}>
                <div className="flex justify-between items-center">
                  <CardTitle className="flex items-center gap-2">
                    <Globe className="h-5 w-5" />
                    <div className="flex-1">
                      <SectionHeader 
                        title="Enhance your Digital Presence" 
                        tooltipText={getTooltipText("socialMedia")} 
                        className="mb-0"
                      />
                    </div>
                  </CardTitle>
                  <Button variant="ghost" size="icon" type="button" className="h-8 w-8">
                    {expandSocialMedia ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </Button>
                </div>
                <CardDescription className="text-sm mt-1">
                  Connect your social media profiles to showcase your brand's online presence and community engagement
                </CardDescription>
              </CardHeader>
              
              {expandSocialMedia && (
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* LinkedIn */}
                    <FormField
                      control={form.control}
                      name="linkedin"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>LinkedIn</FormLabel>
                          <FormControl>
                            <div className="flex">
                              <Linkedin className="h-4 w-4 mt-3 mr-2 text-muted-foreground" />
                              <Input placeholder="https://www.linkedin.com/company/..." {...field} />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    {/* Twitter */}
                    <FormField
                      control={form.control}
                      name="twitter"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Twitter/X</FormLabel>
                          <FormControl>
                            <div className="flex">
                              <Twitter className="h-4 w-4 mt-3 mr-2 text-muted-foreground" />
                              <Input placeholder="https://twitter.com/..." {...field} />
                            </div>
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
                          <FormLabel>Facebook</FormLabel>
                          <FormControl>
                            <div className="flex">
                              <Facebook className="h-4 w-4 mt-3 mr-2 text-muted-foreground" />
                              <Input placeholder="https://www.facebook.com/..." {...field} />
                            </div>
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
                          <FormLabel>Instagram</FormLabel>
                          <FormControl>
                            <div className="flex">
                              <Instagram className="h-4 w-4 mt-3 mr-2 text-muted-foreground" />
                              <Input placeholder="https://www.instagram.com/..." {...field} />
                            </div>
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
                          <FormLabel>TikTok</FormLabel>
                          <FormControl>
                            <div className="flex">
                              <SiTiktok className="h-4 w-4 mt-3 mr-2 text-muted-foreground" />
                              <Input placeholder="https://www.tiktok.com/@..." {...field} />
                            </div>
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
                          <FormLabel>YouTube</FormLabel>
                          <FormControl>
                            <div className="flex">
                              <YoutubeIcon className="h-4 w-4 mt-3 mr-2 text-muted-foreground" />
                              <Input placeholder="https://www.youtube.com/..." {...field} value={field.value || ''} />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  {/* Save Button */}
                  {canEdit && (
                    <div className="flex justify-end mt-4">
                      <Button
                        type="button"
                        onClick={() => onSubmit(form.getValues())}
                        disabled={updateCompany.isPending}
                      >
                        {updateCompany.isPending ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving...
                          </>
                        ) : (
                          <>
                            <Save className="h-4 w-4 mr-2" /> Save
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </CardContent>
              )}
            </Card>
            
            {/* ESG Section (Environmental, Social, Governance) */}
            <Card>
              <CardHeader className="cursor-pointer py-3 px-4" onClick={() => setExpandESG(!expandESG)}>
                <div className="flex justify-between items-center">
                  <CardTitle className="flex items-center gap-2">
                    <Leaf className="h-5 w-5" />
                    <div className="flex-1">
                      <SectionHeader 
                        title="Add your Sustainability & Diversity Credentials" 
                        tooltipText={getTooltipText("esg")} 
                        className="mb-0"
                      />
                    </div>
                  </CardTitle>
                  <Button variant="ghost" size="icon" type="button" className="h-8 w-8">
                    {expandESG ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </Button>
                </div>
                <CardDescription className="text-sm mt-1">
                  Highlight your ESG commitments to attract partners with shared values and meet supplier requirements
                </CardDescription>
              </CardHeader>
              
              {expandESG && (
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {/* Carbon Neutral */}
                    <FormField
                      control={form.control}
                      name="isCarbonNeutral"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0 border p-4 rounded-md">
                          <FormControl>
                            <Checkbox
                              checked={!!field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel className="text-sm font-medium">
                              Carbon Neutral
                            </FormLabel>
                            <FormDescription className="text-xs">
                              Organisation has a net zero carbon footprint
                            </FormDescription>
                          </div>
                        </FormItem>
                      )}
                    />
                    
                    {/* Female Owned */}
                    <FormField
                      control={form.control}
                      name="isFemaleOwned"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0 border p-4 rounded-md">
                          <FormControl>
                            <Checkbox
                              checked={!!field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel className="text-sm font-medium">
                              Female Owned
                            </FormLabel>
                            <FormDescription className="text-xs">
                              51% or more owned by woman/women
                            </FormDescription>
                          </div>
                        </FormItem>
                      )}
                    />
                    
                    {/* LGBT Owned */}
                    <FormField
                      control={form.control}
                      name="isLGBTOwned"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0 border p-4 rounded-md">
                          <FormControl>
                            <Checkbox
                              checked={!!field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel className="text-sm font-medium">
                              LGBT Owned
                            </FormLabel>
                            <FormDescription className="text-xs">
                              51% or more owned by LGBT person(s)
                            </FormDescription>
                          </div>
                        </FormItem>
                      )}
                    />
                    
                    {/* Veteran Business */}
                    <FormField
                      control={form.control}
                      name="isVeteranBusiness"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0 border p-4 rounded-md">
                          <FormControl>
                            <Checkbox
                              checked={!!field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel className="text-sm font-medium">
                              Veteran Owned
                            </FormLabel>
                            <FormDescription className="text-xs">
                              51% or more owned by veteran(s)
                            </FormDescription>
                          </div>
                        </FormItem>
                      )}
                    />
                    
                    {/* Small Business */}
                    <FormField
                      control={form.control}
                      name="isSmallBusiness"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0 border p-4 rounded-md">
                          <FormControl>
                            <Checkbox
                              checked={!!field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel className="text-sm font-medium">
                              Small Business
                            </FormLabel>
                            <FormDescription className="text-xs">
                              Meets small business criteria (varies by country)
                            </FormDescription>
                          </div>
                        </FormItem>
                      )}
                    />
                    
                    {/* Minority Owned */}
                    <FormField
                      control={form.control}
                      name="isMinorityOwned"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0 border p-4 rounded-md">
                          <FormControl>
                            <Checkbox
                              checked={!!field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel className="text-sm font-medium">
                              Minority Owned
                            </FormLabel>
                            <FormDescription className="text-xs">
                              51% or more owned by ethnic minority person(s)
                            </FormDescription>
                          </div>
                        </FormItem>
                      )}
                    />
                    
                    {/* DBS Checked */}
                    <FormField
                      control={form.control}
                      name="isDbsChecked"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0 border p-4 rounded-md">
                          <FormControl>
                            <Checkbox
                              checked={!!field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel className="text-sm font-medium">
                              DBS Checked
                            </FormLabel>
                            <FormDescription className="text-xs">
                              Staff have Disclosure and Barring Service checks
                            </FormDescription>
                          </div>
                        </FormItem>
                      )}
                    />
                    
                    {/* ISO 14001 */}
                    <FormField
                      control={form.control}
                      name="isIso14001"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0 border p-4 rounded-md">
                          <FormControl>
                            <Checkbox
                              checked={!!field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel className="text-sm font-medium">
                              ISO 14001 Certified
                            </FormLabel>
                            <FormDescription className="text-xs">
                              Environmental management system certification
                            </FormDescription>
                          </div>
                        </FormItem>
                      )}
                    />
                    
                    {/* Social Value Enterprise */}
                    <FormField
                      control={form.control}
                      name="isSocialValueBusiness"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0 border p-4 rounded-md">
                          <FormControl>
                            <Checkbox
                              checked={!!field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel className="text-sm font-medium">
                              Social Value Enterprise
                            </FormLabel>
                            <FormDescription className="text-xs">
                              Business focused on delivering social value
                            </FormDescription>
                          </div>
                        </FormItem>
                      )}
                    />
                  </div>

                  {/* Save Button */}
                  {canEdit && (
                    <div className="flex justify-end mt-4">
                      <Button
                        type="button"
                        onClick={() => onSubmit(form.getValues())}
                        disabled={updateCompany.isPending}
                      >
                        {updateCompany.isPending ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving...
                          </>
                        ) : (
                          <>
                            <Save className="h-4 w-4 mr-2" /> Save
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </CardContent>
              )}
            </Card>
            
            {/* Image Gallery Section */}
            <Card>
              <CardHeader className="cursor-pointer py-3 px-4" onClick={() => setExpandImageGallery(!expandImageGallery)}>
                <div className="flex justify-between items-center">
                  <CardTitle className="flex items-center gap-2">
                    <ImageIcon className="h-5 w-5" />
                    <div className="flex-1">
                      <SectionHeader 
                        title="Add your Image Gallery" 
                        tooltipText={getTooltipText("images")} 
                        className="mb-0"
                        showSaveButton={false}
                      />
                    </div>
                  </CardTitle>
                  <Button variant="ghost" size="icon" type="button" className="h-8 w-8">
                    {expandImageGallery ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </Button>
                </div>
                <CardDescription className="text-sm mt-1">
                  Showcase your products, facilities and team to build credibility with potential partners
                </CardDescription>
              </CardHeader>
              
              {expandImageGallery && (
                <CardContent>
                  {company && (
                    <div className="relative" style={{ zIndex: 10 }}>
                      <Tabs defaultValue="gallery" className="w-full">
                        <TabsList className="mb-4">
                          <TabsTrigger value="gallery">Gallery</TabsTrigger>
                          <TabsTrigger value="upload">Upload</TabsTrigger>
                        </TabsList>
                        <TabsContent value="gallery">
                          <ImageGallery companyId={company.id} />
                        </TabsContent>
                        <TabsContent value="upload">
                          {/* We add this div to create a separate stacking context */}
                          <CompanyImageForm 
                            companyId={company.id} 
                            onSuccess={() => {
                              // After successful upload, show a message
                              toast({
                                title: "Image uploaded",
                                description: "Your image has been successfully uploaded and will appear in the gallery.",
                              });
                              // Refresh the gallery data
                              queryClient.invalidateQueries({ queryKey: ['/api/company-images'] });
                            }} 
                          />
                        </TabsContent>
                      </Tabs>
                    </div>
                  )}
                </CardContent>
              )}
            </Card>
            
            {/* SIC Codes Section */}
            <Card>
              <CardHeader className="cursor-pointer py-3 px-4" onClick={() => setExpandSicCodes(!expandSicCodes)}>
                <div className="flex justify-between items-center">
                  <CardTitle className="flex items-center gap-2">
                    <FileCode className="h-5 w-5" />
                    <div className="flex-1">
                      <SectionHeader 
                        title="Industry Classification (SIC Codes)" 
                        tooltipText={getTooltipText("sicCodes")} 
                        className="mb-0"
                        onSave={canEdit ? onSubmit.bind(null, form.getValues()) : undefined}
                        canSave={canEdit}
                        isSaving={updateCompany.isPending}
                      />
                    </div>
                  </CardTitle>
                  <Button variant="ghost" size="icon" type="button" className="h-8 w-8">
                    {expandSicCodes ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </Button>
                </div>
                <CardDescription className="text-sm mt-1">
                  Add your SIC codes to help customers understand your business activities and find relevant suppliers
                </CardDescription>
              </CardHeader>
              
              {expandSicCodes && (
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <FormDescription>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div className="flex items-center gap-1 cursor-help">
                              <HelpCircle className="h-4 w-4 text-muted-foreground" />
                              <span>What are SIC codes?</span>
                            </div>
                          </TooltipTrigger>
                          <TooltipContent className="max-w-sm">
                            <p>
                              Standard Industrial Classification (SIC) codes are used to classify business establishments by their primary type of economic activity. These codes help governments, regulators, and other organisations gather and analyse business data.
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </FormDescription>
                    
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={addSicCode}
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Add SIC Code
                    </Button>
                  </div>
                  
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
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeSicCode(index)}
                      >
                        <Trash2 className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </div>
                  ))}
                </CardContent>
              )}
            </Card>
            
            {/* Form submission UI removed */}
          </form>
        </Form>
      )}
    </div>
  );
}