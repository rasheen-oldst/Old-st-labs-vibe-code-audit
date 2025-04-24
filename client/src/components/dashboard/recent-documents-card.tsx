import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FileText, Plus } from "lucide-react";
import { Contract, BusinessDocument } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";
import { useState } from "react";
import { useLocation } from "wouter";

interface RecentDocumentsCardProps {
  businessDocuments: BusinessDocument[] | undefined;
  contracts: Contract[] | undefined;
  isLoading: boolean;
  onCreateDocument: () => void;
}

export default function RecentDocumentsCard({ 
  businessDocuments, 
  contracts, 
  isLoading,
  onCreateDocument
}: RecentDocumentsCardProps) {
  const [, setLocation] = useLocation();
  const [limit, setLimit] = useState(5);
  
  // Combine business documents and contracts
  const allDocuments = [
    ...(businessDocuments || []).map(doc => ({
      id: `bd-${doc.id}`,
      title: doc.title,
      type: "Business Document",
      createdAt: doc.createdAt,
      status: doc.status,
      url: `/document/${doc.id}`
    })),
    ...(contracts || []).map(contract => ({
      id: `ct-${contract.id}`,
      title: contract.name,
      type: "Contract",
      createdAt: contract.createdAt,
      status: contract.status,
      url: `/contract/${contract.id}`
    }))
  ];
  
  // Sort by creation date, newest first
  const sortedDocuments = allDocuments.sort((a, b) => {
    const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return dateB - dateA;
  });
  
  // Limit to the specified number
  const limitedDocuments = sortedDocuments.slice(0, limit);
  
  if (isLoading) {
    return (
      <Card className="col-span-full">
        <CardHeader className="pb-2">
          <Skeleton className="h-4 w-[250px] mb-2" />
          <Skeleton className="h-3 w-[200px]" />
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }
  
  return (
    <Card className="col-span-full">
      <CardHeader className="pb-2">
        <div className="flex justify-between items-center">
          <CardTitle className="text-lg font-semibold">Recent Documents</CardTitle>
          <Button 
            size="sm" 
            variant="outline" 
            onClick={onCreateDocument} 
            className="flex items-center gap-1"
          >
            <Plus className="h-4 w-4" /> New
          </Button>
        </div>
        <CardDescription>
          Your recently created or updated documents
        </CardDescription>
      </CardHeader>
      <CardContent>
        {limitedDocuments.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <FileText className="h-12 w-12 mx-auto mb-3 text-muted-foreground/50" />
            <p>No documents yet</p>
            <Button 
              variant="link"
              onClick={onCreateDocument} 
              className="mt-2"
            >
              Create your first document
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            {limitedDocuments.map((doc) => (
              <div 
                key={doc.id} 
                className="flex items-center p-2 rounded-md hover:bg-muted transition-colors cursor-pointer"
                onClick={() => setLocation(doc.url)}
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{doc.title}</p>
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <span className="font-medium">{doc.type}</span>
                    <span className="text-muted-foreground/50">•</span>
                    <span>{doc.createdAt ? formatDistanceToNow(new Date(doc.createdAt), { addSuffix: true }) : 'Unknown date'}</span>
                  </p>
                </div>
                <div>
                  <span 
                    className={`text-xs px-2 py-1 rounded-full capitalize
                    ${doc.status === "Published" || doc.status === "current" 
                      ? "bg-green-100 text-green-800"
                      : doc.status === "Draft" || doc.status === "pending"
                        ? "bg-blue-100 text-blue-800"
                        : doc.status === "expired" || doc.status === "renewal_due"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-gray-100 text-gray-800"
                    }`}
                  >
                    {doc.status}
                  </span>
                </div>
              </div>
            ))}
            
            {sortedDocuments.length > limit && (
              <Button 
                variant="ghost" 
                className="w-full text-muted-foreground mt-2"
                onClick={() => setLimit(prev => prev + 5)}
              >
                Show more
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}