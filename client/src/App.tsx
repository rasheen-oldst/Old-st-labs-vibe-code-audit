import { Switch, Route } from "wouter";
import NotFound from "@/pages/not-found";
import AuthPage from "@/pages/auth-page";
import ResetPasswordPage from "@/pages/reset-password";
import Dashboard from "@/pages/dashboard";
import CompanyProfile from "@/pages/company-profile";
import PublicProfile from "@/pages/public-profile";
import Insurance from "@/pages/insurance";
import Certifications from "@/pages/certifications";
import Contracts from "@/pages/contracts";
import Documents from "@/pages/documents";
import RiskRegister from "@/pages/risk-register";
import Vendors from "@/pages/vendors";
import SupplyChain from "@/pages/supply-chain";
import Customers from "@/pages/customers";
import Settings from "@/pages/settings";
import CentralPlexus from "@/pages/admin-portal";
import AdminOrganizationEdit from "@/pages/admin-organization-edit";
import AskSusan from "@/pages/ask-susan";
import CarbonEmissions from "@/pages/carbon-emissions";
import UpgradePage from "@/pages/upgrade";
import { ProtectedRoute } from "./lib/protected-route";
import Layout from "./components/layout/layout";
import { AuthProvider, useAuth } from "./hooks/use-auth";
import { useOrganizations } from "@/hooks/use-organizations";
import { Toaster } from "@/components/ui/toaster";
import OrganizationSelection from "@/components/organization-selection";
import { ModalProvider } from "@/contexts/modal-context";
import BusinessDocumentModal from "@/components/modals/business-document-modal";

function Router() {
  const { user, isLoading: authLoading } = useAuth();
  const { 
    userOrganizations, 
    currentOrganization, 
    isLoading: orgsLoading, 
    switchOrganization 
  } = useOrganizations();

  // Show loading only during initial auth/org loading, not during refetches
  // This prevents the entire app from unmounting during routine data refetches
  if (authLoading || (user && orgsLoading && !userOrganizations?.length)) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#00BA5A]"></div>
      </div>
    );
  }

  // If user is logged in, determine organization selection needs
  if (user && userOrganizations && userOrganizations.length > 0) {
    // If user has exactly one organization but no current org set, auto-switch
    if (userOrganizations.length === 1 && !currentOrganization) {
      switchOrganization(userOrganizations[0].id);
      return (
        <div className="flex items-center justify-center min-h-screen">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#00BA5A]"></div>
          <p className="ml-3 text-gray-600">Setting up your workspace...</p>
        </div>
      );
    }

    // If user has multiple organizations but no current org set, show selection
    if (userOrganizations.length > 1 && !currentOrganization) {
      return <OrganizationSelection onOrganizationSelected={() => {}} />;
    }
  }

  return (
    <Switch>
      <Route path="/auth" component={AuthPage} />
      <Route path="/reset-password" component={ResetPasswordPage} />
      <Route path="/public/companies/:uniqueId" component={PublicProfile} />
      <Route path="/companies/:uniqueId" component={PublicProfile} />
      <ProtectedRoute path="/" component={() => <Layout><Dashboard /></Layout>} />
      <ProtectedRoute path="/dashboard" component={() => <Layout><Dashboard /></Layout>} />
      <ProtectedRoute path="/company" component={() => <Layout><CompanyProfile /></Layout>} />
      <ProtectedRoute path="/insurance" component={() => <Layout><Insurance /></Layout>} />
      <ProtectedRoute path="/certifications" component={() => <Layout><Certifications /></Layout>} />
      <ProtectedRoute path="/contracts" component={() => <Layout><Contracts /></Layout>} />
      <ProtectedRoute path="/documents" component={() => <Layout><Documents /></Layout>} />
      <ProtectedRoute path="/risk-register" component={() => <Layout><RiskRegister /></Layout>} />
      <ProtectedRoute path="/vendors" component={() => <Layout><Vendors /></Layout>} />
      <ProtectedRoute path="/supply-chain" component={() => <Layout><SupplyChain /></Layout>} />
      <ProtectedRoute path="/customers" component={() => <Layout><Customers /></Layout>} />
      <ProtectedRoute path="/carbon-emissions" component={() => <Layout><CarbonEmissions /></Layout>} />
      <ProtectedRoute path="/ask-susan" component={() => <Layout><AskSusan /></Layout>} />
      <ProtectedRoute path="/upgrade" component={() => <Layout><UpgradePage /></Layout>} />
      <ProtectedRoute path="/settings" component={() => <Layout><Settings /></Layout>} />
      <ProtectedRoute path="/admin/organizations/:id" component={() => <Layout><AdminOrganizationEdit /></Layout>} />
      <ProtectedRoute path="/admin/organization/:id" component={() => <Layout><AdminOrganizationEdit /></Layout>} />
      <ProtectedRoute path="/admin-portal" component={() => <Layout><CentralPlexus /></Layout>} />
      <ProtectedRoute path="/admin" component={() => <Layout><CentralPlexus /></Layout>} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return <Router />;
}

function AppWithProviders() {
  return (
    <AuthProvider>
      <ModalProvider>
        <App />
        <BusinessDocumentModal />
        <Toaster />
      </ModalProvider>
    </AuthProvider>
  );
}

export default AppWithProviders;
