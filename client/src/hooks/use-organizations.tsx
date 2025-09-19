import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

// Types for organization data
export interface Organization {
  id: number;
  name: string;
  role: 'administrator' | 'user' | 'viewer';
}

export interface OrganizationSessionData {
  currentOrgId: number | null;
  currentOrg: Organization | null;
  availableOrgs: Organization[];
}

// Custom hook for organization management
export function useOrganizations() {
  const queryClient = useQueryClient();

  // Get user's organizations
  const {
    data: userOrganizations = [],
    isLoading: isLoadingOrgs,
    error: orgsError
  } = useQuery<Organization[]>({
    queryKey: ["/api/me/orgs"],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Get current organization session data
  const {
    data: sessionData,
    isLoading: isLoadingSession,
    error: sessionError
  } = useQuery<OrganizationSessionData>({
    queryKey: ["/api/session/org"],
    staleTime: 1 * 60 * 1000, // 1 minute
  });

  // Switch organization mutation
  const switchOrganizationMutation = useMutation({
    mutationFn: async (orgId: number) => {
      const response = await apiRequest("POST", "/api/session/org", { orgId });
      return response;
    },
    onSuccess: () => {
      // Invalidate all queries when organization changes
      queryClient.invalidateQueries();
      
      // Force immediate refetch of session data
      queryClient.invalidateQueries({ queryKey: ["/api/session/org"] });
      queryClient.invalidateQueries({ queryKey: ["/api/me/orgs"] });
      
      // Invalidate all dashboard-related queries that depend on organization
      queryClient.invalidateQueries({ queryKey: ["/api/certifications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/insurances"] });
      queryClient.invalidateQueries({ queryKey: ["/api/business-documents"] });
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      queryClient.invalidateQueries({ queryKey: ["/api/contracts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/risks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/carbon-emissions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      queryClient.invalidateQueries({ queryKey: ["/api/vendors"] });
      queryClient.invalidateQueries({ queryKey: ["/api/customer-connections"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
      queryClient.invalidateQueries({ queryKey: ["/api/company-images"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-usage"] });
      
      // Remove the page reload - let React Query handle the data refresh
    },
    onError: (error) => {
      console.error("Failed to switch organization:", error);
    },
  });

  const currentOrganization = sessionData?.currentOrg;
  const currentOrgId = sessionData?.currentOrgId;
  const hasMultipleOrganizations = userOrganizations.length > 1;

  return {
    // Data
    userOrganizations,
    currentOrganization,
    currentOrgId,
    sessionData,
    hasMultipleOrganizations,

    // Loading states
    isLoading: isLoadingOrgs || isLoadingSession,
    isLoadingOrgs,
    isLoadingSession,

    // Errors
    error: orgsError || sessionError,
    orgsError,
    sessionError,

    // Actions
    switchOrganization: switchOrganizationMutation.mutate,
    isSwitching: switchOrganizationMutation.isPending,
  };
}