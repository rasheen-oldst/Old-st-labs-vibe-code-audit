import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, Clock, AlertTriangle, Plus, FileText, Users } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Insurance, Certification, Contract, BusinessDocument } from "@shared/schema";

export function SuggestedActionsCard() {
  const { data: insurances } = useQuery<Insurance[]>({
    queryKey: ["/api/insurances"],
  });

  const { data: certifications } = useQuery<Certification[]>({
    queryKey: ["/api/certifications"],
  });

  const { data: contracts } = useQuery<Contract[]>({
    queryKey: ["/api/contracts"],
  });

  const { data: businessDocuments } = useQuery<BusinessDocument[]>({
    queryKey: ["/api/business-documents"],
  });

  // Calculate suggested actions
  const actions = [];

  // Check for expiring items
  const now = new Date();
  const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const expiringInsurances = insurances?.filter(insurance => {
    const expiryDate = new Date(insurance.expiryDate);
    return expiryDate <= thirtyDaysFromNow && expiryDate > now;
  }) || [];

  const expiringCertifications = certifications?.filter(cert => {
    const expiryDate = new Date(cert.expiryDate);
    return expiryDate <= thirtyDaysFromNow && expiryDate > now;
  }) || [];

  if (expiringInsurances.length > 0) {
    actions.push({
      title: "Renew Insurance Policies",
      description: `${expiringInsurances.length} insurance ${expiringInsurances.length === 1 ? 'policy expires' : 'policies expire'} soon`,
      priority: "high",
      icon: AlertTriangle,
      action: "Review Insurance"
    });
  }

  if (expiringCertifications.length > 0) {
    actions.push({
      title: "Renew Certifications",
      description: `${expiringCertifications.length} ${expiringCertifications.length === 1 ? 'certification expires' : 'certifications expire'} soon`,
      priority: "high",
      icon: AlertTriangle,
      action: "Review Certifications"
    });
  }

  // Check for missing documents
  const totalDocs = (businessDocuments?.length || 0) + (contracts?.length || 0);
  if (totalDocs < 5) {
    actions.push({
      title: "Upload Key Documents",
      description: "Add more business documents to improve compliance",
      priority: "medium",
      icon: FileText,
      action: "Upload Documents"
    });
  }

  // Check for supplier diversity
  actions.push({
    title: "Expand Supplier Network",
    description: "Connect with diverse suppliers to strengthen your supply chain",
    priority: "low",
    icon: Users,
    action: "Find Suppliers"
  });

  // Default action if no specific actions needed
  if (actions.length === 0) {
    actions.push({
      title: "All Up to Date",
      description: "Your compliance and documentation is current",
      priority: "completed",
      icon: CheckCircle,
      action: "Well Done"
    });
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high": return "bg-red-100 text-red-800 border-red-200";
      case "medium": return "bg-yellow-100 text-yellow-800 border-yellow-200";
      case "low": return "bg-blue-100 text-blue-800 border-blue-200";
      case "completed": return "bg-green-100 text-green-800 border-green-200";
      default: return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  const getPriorityIcon = (priority: string) => {
    switch (priority) {
      case "high": return AlertTriangle;
      case "medium": return Clock;
      case "low": return Plus;
      case "completed": return CheckCircle;
      default: return FileText;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg font-semibold text-gray-900 flex items-center gap-2">
          <Clock className="h-5 w-5 text-blue-600" />
          Suggested Next Actions
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {actions.slice(0, 3).map((action, index) => {
          const IconComponent = action.icon;
          return (
            <div key={index} className="flex items-start gap-3 p-3 rounded-lg border bg-gray-50">
              <IconComponent className={`h-5 w-5 mt-0.5 ${
                action.priority === 'high' ? 'text-red-600' :
                action.priority === 'medium' ? 'text-yellow-600' :
                action.priority === 'completed' ? 'text-green-600' :
                'text-blue-600'
              }`} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h4 className="font-medium text-sm text-gray-900">{action.title}</h4>
                  <Badge className={`text-xs ${getPriorityColor(action.priority)}`}>
                    {action.priority}
                  </Badge>
                </div>
                <p className="text-xs text-gray-600">{action.description}</p>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}