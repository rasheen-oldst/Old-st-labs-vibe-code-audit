import { useQuery } from "@tanstack/react-query";
import { Insurance, Certification, Contract } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";

/**
 * Custom hook to fetch and calculate alerts across the application
 * Returns count of alerts for each category and total count
 */
export function useAlerts() {
  const { user } = useAuth();
  
  // Fetch insurances to check for alerts
  const { data: insurances = [] } = useQuery<Insurance[]>({
    queryKey: ["/api/insurances"],
    enabled: !!user,
  });

  // Fetch certifications to check for alerts
  const { data: certifications = [] } = useQuery<Certification[]>({
    queryKey: ["/api/certifications"],
    enabled: !!user,
  });
  
  // Fetch contracts to check for alerts
  const { data: contracts = [] } = useQuery<Contract[]>({
    queryKey: ["/api/contracts"],
    enabled: !!user,
  });

  // Count insurances needing attention (renewal due or expired, but not archived)
  const alertInsurances = insurances.filter(insurance => 
    insurance.status === "renewal_due" || insurance.status === "expired"
  );
  
  // Count certifications needing attention (renewal due or expired, but not archived)
  const alertCertifications = certifications.filter(certification => 
    certification.status === "renewal_due" || certification.status === "expired"
  );
  
  // Calculate contracts needing attention (expiring soon or expired, but not archived)
  const alertContracts = contracts.filter(contract => {
    if (contract.status === "archived") return false;
    
    // Check if contract is expiring within 30 days or already expired
    const today = new Date();
    const expiryDate = new Date(contract.expiryDate);
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(today.getDate() + 30);
    
    return expiryDate < today || expiryDate <= thirtyDaysFromNow;
  });

  // Calculate total alerts
  const totalAlerts = alertInsurances.length + alertCertifications.length + alertContracts.length;
  
  return {
    alertInsurances,
    alertCertifications,
    alertContracts,
    totalAlerts,
  };
}