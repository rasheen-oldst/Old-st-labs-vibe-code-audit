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
import AskSusan from "@/pages/ask-susan";
import CarbonEmissions from "@/pages/carbon-emissions";
import UpgradePage from "@/pages/upgrade";
import { ProtectedRoute } from "./lib/protected-route";
import Layout from "./components/layout/layout";
import { AuthProvider } from "./hooks/use-auth";
import { Toaster } from "@/components/ui/toaster";

function Router() {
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
      <ProtectedRoute path="/admin-portal" component={() => <Layout><CentralPlexus /></Layout>} />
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
      <App />
      <Toaster />
    </AuthProvider>
  );
}

export default AppWithProviders;
