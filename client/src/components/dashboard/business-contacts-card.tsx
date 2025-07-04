import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Building2, Mail, Phone, User, Copy } from "lucide-react";
import { Company } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";

interface BusinessContactsCardProps {
  className?: string;
}

export default function BusinessContactsCard({ className }: BusinessContactsCardProps) {
  const { toast } = useToast();
  const { data: companies, isLoading } = useQuery<Company[]>({
    queryKey: ["/api/companies"],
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
                      {keyContact?.email && (
                        <div className="flex gap-2">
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
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}