import React, { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Building2, Mail, Phone, User, Copy, Trash2, AlertTriangle } from "lucide-react";
import { Company } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface BusinessContactsCardProps {
  className?: string;
}

export default function BusinessContactsCard({ className }: BusinessContactsCardProps) {
  const { toast } = useToast();
  const [organizationToDelete, setOrganizationToDelete] = useState<Company | null>(null);
  
  const { data: companies, isLoading } = useQuery<Company[]>({
    queryKey: ["/api/companies"],
  });

  // Delete organization mutation
  const deleteOrganizationMutation = useMutation({
    mutationFn: async (companyId: number) => {
      return apiRequest(`/api/companies/${companyId}`, {
        method: "DELETE",
      });
    },
    onSuccess: (data) => {
      toast({
        title: "Organization deleted",
        description: `${data.deletedOrganization.name} has been permanently deleted`,
      });
      // Refetch the companies list to update the UI
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      setOrganizationToDelete(null);
    },
    onError: (error: any) => {
      toast({
        title: "Delete failed",
        description: error.message || "Failed to delete organization",
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Business Contacts
          </CardTitle>
          <CardDescription>
            Key contacts for all businesses with Buybill accounts
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!companies || companies.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Business Contacts
          </CardTitle>
          <CardDescription>
            Key contacts for all businesses with Buybill accounts
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-500 text-center py-4">
            No businesses found
          </p>
        </CardContent>
      </Card>
    );
  }

  // Extract key contact from directors array
  const getKeyContact = (company: Company) => {
    if (company.directors && Array.isArray(company.directors) && company.directors.length > 0) {
      // Return the first director as the key contact
      return company.directors[0];
    }
    return null;
  };

  const copyEmail = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      toast({
        title: "Email copied",
        description: `${email} copied to clipboard`,
      });
    } catch (error) {
      toast({
        title: "Copy failed",
        description: "Unable to copy email to clipboard",
        variant: "destructive",
      });
    }
  };

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Building2 className="h-5 w-5" />
          Business Contacts
        </CardTitle>
        <CardDescription>
          Key contacts for all businesses with Buybill accounts
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Business Name</TableHead>
                <TableHead>Buybill ID</TableHead>
                <TableHead>Key Contact</TableHead>
                <TableHead>Contact Email</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {companies.map((company) => {
                const keyContact = getKeyContact(company);
                return (
                  <TableRow key={company.id}>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium">{company.name}</span>
                        {company.organizationType && (
                          <Badge variant="outline" className="w-fit text-xs mt-1">
                            {company.organizationType}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <code className="text-sm bg-gray-100 px-2 py-1 rounded">
                        {company.uniqueId}
                      </code>
                    </TableCell>
                    <TableCell>
                      {keyContact ? (
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4 text-gray-400" />
                          <div className="flex flex-col">
                            <span className="font-medium">{keyContact.name}</span>
                            {keyContact.position && (
                              <span className="text-xs text-gray-500">{keyContact.position}</span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <span className="text-gray-400 text-sm">No contact</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {keyContact?.email ? (
                        <div className="flex items-center gap-2">
                          <Mail className="h-4 w-4 text-gray-400" />
                          <span className="text-sm">{keyContact.email}</span>
                        </div>
                      ) : (
                        <span className="text-gray-400 text-sm">No email</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        {keyContact?.email && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => copyEmail(keyContact.email)}
                              className="h-8 px-2"
                            >
                              Copy
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              asChild
                              className="h-8 px-2"
                            >
                              <a href={`mailto:${keyContact.email}`}>
                                <Mail className="h-3 w-3" />
                              </a>
                            </Button>
                          </>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setOrganizationToDelete(company)}
                          className="h-8 px-2 text-red-600 hover:text-red-700 hover:bg-red-50"
                          data-testid={`button-delete-organization-${company.id}`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>

      {/* Confirmation Modal */}
      <AlertDialog open={!!organizationToDelete} onOpenChange={() => setOrganizationToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              Delete Organization
            </AlertDialogTitle>
            <AlertDialogDescription className="text-left">
              <div className="space-y-3">
                <p>
                  Are you sure you want to permanently delete this organization? This action cannot be undone.
                </p>
                {organizationToDelete && (
                  <div className="bg-gray-50 p-3 rounded-md">
                    <div className="text-sm font-medium text-gray-900">Organization Details:</div>
                    <div className="text-sm text-gray-700 mt-1">
                      <div><strong>Name:</strong> {organizationToDelete.name}</div>
                      <div><strong>Buybill ID:</strong> {organizationToDelete.uniqueId}</div>
                      {organizationToDelete.organizationType && (
                        <div><strong>Type:</strong> {organizationToDelete.organizationType}</div>
                      )}
                    </div>
                  </div>
                )}
                <div className="bg-red-50 border border-red-200 p-3 rounded-md">
                  <div className="text-sm text-red-800">
                    <strong>Warning:</strong> This will permanently remove:
                  </div>
                  <ul className="text-xs text-red-700 mt-1 ml-4 list-disc">
                    <li>All organization data and documents</li>
                    <li>User associations with this organization</li>
                    <li>Supply chain relationships</li>
                    <li>All related contracts, insurances, and certifications</li>
                  </ul>
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel 
              onClick={() => setOrganizationToDelete(null)}
              data-testid="button-cancel-delete"
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (organizationToDelete) {
                  deleteOrganizationMutation.mutate(organizationToDelete.id);
                }
              }}
              disabled={deleteOrganizationMutation.isPending}
              className="bg-red-600 hover:bg-red-700 focus:ring-red-600"
              data-testid="button-confirm-delete"
            >
              {deleteOrganizationMutation.isPending ? "Deleting..." : "Delete Organization"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}