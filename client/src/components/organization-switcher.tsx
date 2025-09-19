import { useState } from "react";
import { Building2, Check, ChevronDown, Loader2, Plus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useOrganizations } from "@/hooks/use-organizations";
import CreateOrganizationModal from "@/components/modals/create-organization-modal";

export default function OrganizationSwitcher() {
  const {
    userOrganizations,
    currentOrganization,
    currentOrgId,
    hasMultipleOrganizations,
    isLoading,
    switchOrganization,
    isSwitching,
  } = useOrganizations();
  
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Show switcher even with one organization for ability to create new ones
  // Only hide if we have no organizations at all (loading state)

  // Show loading state
  if (isLoading || !currentOrganization) {
    return (
      <Button variant="ghost" size="sm" disabled className="flex items-center gap-2">
        <Building2 className="h-4 w-4" />
        <Loader2 className="h-3 w-3 animate-spin" />
      </Button>
    );
  }

  const handleCreateSuccess = (organization: { id: number; name: string; uniqueId: string; role: string }) => {
    // The backend automatically switches to the new organization
    // and the cache invalidation will trigger a refetch
    setIsCreateModalOpen(false);
  };

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case 'administrator':
        return 'default';
      case 'user':
        return 'secondary';
      case 'viewer':
        return 'outline';
      default:
        return 'outline';
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'administrator':
        return 'Admin';
      case 'user':
        return 'User';
      case 'viewer':
        return 'Viewer';
      default:
        return role;
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button 
            variant="ghost" 
            size="sm" 
            className="flex items-center gap-2 max-w-xs"
            disabled={isSwitching}
            data-testid="button-org-switcher"
          >
            <Building2 className="h-4 w-4 text-neutral-500" />
            <span className="truncate text-sm font-medium text-neutral-700">
              {currentOrganization.name}
            </span>
            {isSwitching ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <ChevronDown className="h-3 w-3 text-neutral-500" />
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel className="text-xs text-neutral-500 font-normal">
            Switch Organization
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          
          {userOrganizations.map((org) => (
            <DropdownMenuItem
              key={org.id}
              onClick={() => {
                if (org.id !== currentOrgId && !isSwitching) {
                  switchOrganization(org.id);
                }
              }}
              className="flex items-center justify-between p-3 cursor-pointer"
              disabled={isSwitching}
              data-testid={`org-option-${org.id}`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm truncate">
                    {org.name}
                  </span>
                  {org.id === currentOrgId && (
                    <Check className="h-4 w-4 text-primary" />
                  )}
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <Badge 
                    variant={getRoleBadgeVariant(org.role)} 
                    className="text-xs"
                  >
                    {getRoleLabel(org.role)}
                  </Badge>
                </div>
              </div>
            </DropdownMenuItem>
          ))}
          
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => setIsCreateModalOpen(true)}
            className="flex items-center gap-2 p-3 cursor-pointer text-primary"
            disabled={isSwitching}
            data-testid="button-create-organization"
          >
            <Plus className="h-4 w-4" />
            <span className="font-medium text-sm">
              Create New Organization
            </span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <CreateOrganizationModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={handleCreateSuccess}
      />
    </>
  );
}