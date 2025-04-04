import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Document } from "@shared/schema";
import { Skeleton } from "@/components/ui/skeleton";
import { Eye, Download, MoreHorizontal, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface DocumentStatusProps {
  documents?: Document[];
  isLoading: boolean;
  onUploadDocument: () => void;
}

export default function DocumentStatus({
  documents,
  isLoading,
  onUploadDocument,
}: DocumentStatusProps) {
  // Format document status for display
  const formatStatus = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Active</Badge>;
      case "expired":
        return <Badge className="bg-red-100 text-red-800 hover:bg-red-100">Expired</Badge>;
      case "expiring_soon":
        return <Badge className="bg-orange-100 text-orange-800 hover:bg-orange-100">Expiring Soon</Badge>;
      case "for_review":
        return <Badge className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100">For Review</Badge>;
      default:
        return <Badge className="bg-gray-100 text-gray-800 hover:bg-gray-100">{status}</Badge>;
    }
  };

  // Format document type for display
  const formatType = (type: string) => {
    return type.charAt(0).toUpperCase() + type.slice(1);
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-neutral-200 p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-neutral-800">Document Status</h3>
        <Link href="/documents">
          <Button variant="link" onClick={onUploadDocument} className="h-auto p-0 text-primary text-sm font-medium">
            Manage Documents
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : !documents || documents.length === 0 ? (
        <div className="text-center py-8">
          <FileText className="mx-auto h-12 w-12 text-neutral-300" />
          <h3 className="mt-4 text-lg font-medium text-neutral-700">No documents found</h3>
          <p className="mt-1 text-neutral-500">Upload your first document to get started</p>
          <Button onClick={onUploadDocument} className="mt-4">
            Upload Document
          </Button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Document</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Expiration</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {documents.slice(0, 4).map((doc) => (
                <TableRow key={doc.id} className="hover:bg-neutral-50">
                  <TableCell>
                    <div className="flex items-center">
                      <FileText className="text-blue-500 mr-2 h-5 w-5" />
                      <span className="font-medium text-neutral-800">{doc.name}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-neutral-600">
                    {formatType(doc.type)}
                  </TableCell>
                  <TableCell>{formatStatus(doc.status)}</TableCell>
                  <TableCell className="text-neutral-600">
                    {doc.expirationDate
                      ? format(new Date(doc.expirationDate), "MMM dd, yyyy")
                      : "N/A"}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end">
                      <Button variant="ghost" size="icon" title="View">
                        <Eye className="h-4 w-4 text-primary" />
                      </Button>
                      <Button variant="ghost" size="icon" title="Download">
                        <Download className="h-4 w-4 text-neutral-600" />
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4 text-neutral-600" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem>View Details</DropdownMenuItem>
                          <DropdownMenuItem>Download</DropdownMenuItem>
                          <DropdownMenuItem>Share</DropdownMenuItem>
                          <DropdownMenuItem className="text-red-600">Delete</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
