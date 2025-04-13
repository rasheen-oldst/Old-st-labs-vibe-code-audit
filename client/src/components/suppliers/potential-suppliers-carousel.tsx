import React, { useEffect, useState, useCallback } from 'react';
import { EmblaCarouselType, EmblaOptionsType } from 'embla-carousel';
import useEmblaCarousel from 'embla-carousel-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Building, MapPin, User2, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { apiRequest, queryClient } from '@/lib/queryClient';

type Company = {
  id: number;
  uniqueId: string;
  name: string;
  organizationType: string;
  city: string;
  country: string;
  industry: string;
};

export function PotentialSuppliersCarousel({ 
  currentCompanyId
}: { 
  currentCompanyId: number;
}) {
  const { toast } = useToast();
  const [emblaRef, emblaApi] = useEmblaCarousel({ 
    loop: false,
    align: 'start',
    dragFree: true,
    containScroll: 'trimSnaps'
  });
  const [sendingInvite, setSendingInvite] = useState<number | null>(null);
  
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);
  
  const onScroll = useCallback(() => {
    if (!emblaApi) return;
    setCanScrollPrev(emblaApi.canScrollPrev());
    setCanScrollNext(emblaApi.canScrollNext());
  }, [emblaApi]);
  
  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);
  
  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);
  
  useEffect(() => {
    if (!emblaApi) return;
    
    onScroll();
    emblaApi.on('scroll', onScroll);
    emblaApi.on('reInit', onScroll);
    
    console.log('Carousel initialized with slides:', emblaApi.slideNodes().length);
    
    return () => {
      emblaApi.off('select', onScroll);
      emblaApi.off('reInit', onScroll);
    };
  }, [emblaApi, onScroll]);

  // Fetch all companies
  const { data: companies, isLoading, isError, error } = useQuery<Company[]>({
    queryKey: ['/api/public/companies'],
    queryFn: async () => {
      console.log('Fetching potential suppliers...');
      try {
        // Since the search endpoint requires a query parameter, we'll use a fixed query
        // that should return all companies (or we could create a dedicated endpoint for this)
        const res = await fetch('/api/public/companies/search?query=a');
        if (!res.ok) {
          console.error('Error fetching companies:', res.status, res.statusText);
          return []; // Return empty array instead of throwing
        }
        const data = await res.json();
        console.log('Found potential suppliers:', data.length);
        return data;
      } catch (err) {
        console.error('Error fetching potential suppliers:', err);
        return []; // Return empty array on any error
      }
    },
    retry: 1, // Only retry once to avoid too many failed requests
    retryDelay: 1000 // Wait 1 second between retries
  });

  // Filter out the current company
  const potentialSuppliers = companies?.filter(company => company.id !== currentCompanyId) || [];

  // Create mutation for sending connection requests
  const sendConnectionRequest = useMutation({
    mutationFn: async (supplierCompanyId: number) => {
      // In this case, the supplier is the company we're connecting with
      // and we (currentCompanyId) are the customer
      const response = await apiRequest("POST", "/api/customer-connections", {
        supplierCompanyId: supplierCompanyId,
        customerCompanyId: currentCompanyId,
        requestMessage: "I'd like to connect with your organization as a customer."
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || "Failed to send connection request");
      }
      
      return await response.json();
    },
    onSuccess: () => {
      toast({
        title: "Request sent",
        description: "Your connection request was sent successfully"
      });
      setSendingInvite(null);
      // Refresh the connections lists to show updated pending status
      queryClient.invalidateQueries({ queryKey: ["/api/customer-connections/as-supplier"] });
      queryClient.invalidateQueries({ queryKey: ["/api/customer-connections/as-customer"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Request failed",
        description: error.message || "Failed to send connection request",
        variant: "destructive"
      });
      setSendingInvite(null);
    }
  });

  // Handle invitation click
  const handleInvite = (company: Company) => {
    setSendingInvite(company.id);
    sendConnectionRequest.mutate(company.id);
  };

  // Avoid showing component at all if we can't get any suppliers
  if (isError || (!isLoading && !potentialSuppliers.length)) {
    return null;
  }

  return (
    <div className="mt-8">
      <h3 className="text-lg font-medium text-neutral-700 mb-4">Potential Suppliers</h3>
      
      {isLoading ? (
        // Show loading skeleton
        <div className="flex space-x-4 overflow-hidden">
          <Skeleton className="h-48 min-w-[250px] rounded-md" />
          <Skeleton className="h-48 min-w-[250px] rounded-md" />
        </div>
      ) : potentialSuppliers.length > 0 ? (
        // Show carousel if we have suppliers
        <div className="relative">
          <div className="overflow-hidden" ref={emblaRef}>
            <div className="flex space-x-3">
              {potentialSuppliers.map((company) => (
                <div key={company.id} className="min-w-[250px] flex-shrink-0">
                  <Card className="h-full border hover:shadow-md transition-all">
                    <CardContent className="p-4">
                      <div className="flex items-center space-x-2">
                        <div className="bg-primary-50 text-primary rounded-full p-2">
                          <Building className="h-5 w-5" />
                        </div>
                        <div className="flex-1 overflow-hidden">
                          <h4 className="font-medium text-neutral-800 truncate">{company.name}</h4>
                          <p className="text-xs text-neutral-500">{company.uniqueId}</p>
                        </div>
                      </div>

                      <div className="mt-3 space-y-2">
                        <div className="flex items-center text-xs text-neutral-600">
                          <Building className="h-3.5 w-3.5 mr-1.5 text-neutral-400" />
                          <span>{company.organizationType}</span>
                        </div>
                        <div className="flex items-start text-xs text-neutral-600">
                          <MapPin className="h-3.5 w-3.5 mr-1.5 text-neutral-400 mt-0.5" />
                          <span>{company.city}, {company.country}</span>
                        </div>
                        <div className="flex items-center text-xs text-neutral-600">
                          <User2 className="h-3.5 w-3.5 mr-1.5 text-neutral-400" />
                          <span>{company.industry}</span>
                        </div>
                      </div>

                      <div className="flex gap-2 mt-4">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="flex-1"
                          onClick={() => window.open(`/public/companies/${company.uniqueId}`, '_blank')}
                        >
                          View
                        </Button>
                        <Button 
                          variant="default" 
                          size="sm" 
                          className="flex-1"
                          onClick={() => handleInvite(company)}
                          disabled={sendingInvite === company.id}
                        >
                          {sendingInvite === company.id ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> 
                              Sending...
                            </>
                          ) : (
                            "Connect"
                          )}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              ))}
            </div>
          </div>
          
          {/* Navigation buttons */}
          <Button 
            variant="outline" 
            size="icon" 
            className="absolute top-1/2 left-0 transform -translate-y-1/2 bg-white shadow-md rounded-full h-10 w-10 p-0 border border-gray-200 hover:bg-gray-50 z-10"
            onClick={scrollPrev}
            disabled={!canScrollPrev}
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
          
          <Button 
            variant="outline" 
            size="icon" 
            className="absolute top-1/2 right-0 transform -translate-y-1/2 bg-white shadow-md rounded-full h-10 w-10 p-0 border border-gray-200 hover:bg-gray-50 z-10"
            onClick={scrollNext}
            disabled={!canScrollNext}
          >
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>
      ) : (
        // Show error/empty state
        <div className="p-4 text-center text-neutral-600">
          <p>Unable to load potential suppliers at this time.</p>
        </div>
      )}
    </div>
  );
}