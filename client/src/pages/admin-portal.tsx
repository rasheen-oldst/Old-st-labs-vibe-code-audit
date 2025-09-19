import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { useLocation } from 'wouter';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer 
} from 'recharts';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import BusinessContactsCard from '@/components/dashboard/business-contacts-card';

// Types for the analytics data
interface MonthlyStats {
  month: string;
  count: number;
}

// Admin portal only accessible to the admin user with id 1 or user with role='administrator'
export default function AdminPortal() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('users');
  const [, setLocation] = useLocation();

  // Redirect if not admin
  if (!user || (user.id !== 1 && user.role !== 'administrator')) {
    setLocation("/");
    return null;
  }

  // Type for user data
  interface UserData {
    id: number;
    username: string;
    email: string;
    role: string;
    companyId: number | null;
    createdAt: string;
  }

  // Get all users
  const {
    data: userData,
    isLoading: userLoading,
    error: userError
  } = useQuery<UserData[]>({
    queryKey: ['/api/admin/users'],
    staleTime: 60 * 1000, // 1 minute
  });

  // Get user registrations by month
  const {
    data: userMonthlyData,
    isLoading: userMonthlyLoading,
    error: userMonthlyError
  } = useQuery<MonthlyStats[]>({
    queryKey: ['/api/admin/users/monthly'],
    staleTime: 60 * 1000, // 1 minute
  });

  // Get company registrations by month
  const {
    data: companyMonthlyData,
    isLoading: companyMonthlyLoading,
    error: companyMonthlyError
  } = useQuery<MonthlyStats[]>({
    queryKey: ['/api/admin/companies/monthly'],
    staleTime: 60 * 1000, // 1 minute
  });

  // Get login activity by month
  const {
    data: loginMonthlyData,
    isLoading: loginMonthlyLoading,
    error: loginMonthlyError
  } = useQuery<MonthlyStats[]>({
    queryKey: ['/api/admin/logins/monthly'],
    staleTime: 60 * 1000, // 1 minute
  });

  // Get organization count
  const {
    data: organizationCountData,
    isLoading: organizationCountLoading,
    error: organizationCountError
  } = useQuery<{ totalOrganizations: number }>({
    queryKey: ['/api/admin/organizations/count'],
    staleTime: 60 * 1000, // 1 minute
  });

  useEffect(() => {
    if (userError) {
      toast({
        title: 'Error fetching users',
        description: 'There was a problem fetching user data.',
        variant: 'destructive',
      });
    }
    
    if (userMonthlyError || companyMonthlyError || loginMonthlyError || organizationCountError) {
      toast({
        title: 'Error fetching statistics',
        description: 'There was a problem fetching analytics data.',
        variant: 'destructive',
      });
    }
  }, [userError, userMonthlyError, companyMonthlyError, loginMonthlyError, organizationCountError, toast]);

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Central Plexus</h1>
        <p className="text-muted-foreground mt-2">
          System-wide analytics and monitoring
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Total Users</CardTitle>
            <CardDescription>All registered users</CardDescription>
          </CardHeader>
          <CardContent>
            {userLoading ? (
              <Skeleton className="h-12 w-24" />
            ) : (
              <div className="text-3xl font-bold">
                {userData?.length || 0}
              </div>
            )}
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Total Organizations</CardTitle>
            <CardDescription>Active companies</CardDescription>
          </CardHeader>
          <CardContent>
            {organizationCountLoading ? (
              <Skeleton className="h-12 w-24" />
            ) : (
              <div className="text-3xl font-bold">
                {organizationCountData?.totalOrganizations || 0}
              </div>
            )}
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Active Sessions</CardTitle>
            <CardDescription>Current month logins</CardDescription>
          </CardHeader>
          <CardContent>
            {loginMonthlyLoading ? (
              <Skeleton className="h-12 w-24" />
            ) : (
              <div className="text-3xl font-bold">
                {loginMonthlyData && loginMonthlyData.length > 0 
                  ? loginMonthlyData[loginMonthlyData.length - 1].count 
                  : 0}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="users">User Growth</TabsTrigger>
          <TabsTrigger value="companies">Organization Growth</TabsTrigger>
          <TabsTrigger value="logins">Login Activity</TabsTrigger>
          <TabsTrigger value="contacts">Business Contacts</TabsTrigger>
        </TabsList>
        
        <TabsContent value="users" className="mt-0">
          <Card>
            <CardHeader>
              <CardTitle>Monthly User Registrations</CardTitle>
              <CardDescription>Number of new users by month</CardDescription>
            </CardHeader>
            <CardContent>
              {userMonthlyLoading ? (
                <Skeleton className="h-[350px] w-full" />
              ) : (
                <div className="h-[350px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={userMonthlyData || []}
                      margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="count" name="New Users" fill="#8884d8" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="companies" className="mt-0">
          <Card>
            <CardHeader>
              <CardTitle>Monthly Organization Registrations</CardTitle>
              <CardDescription>Number of new organizations by month</CardDescription>
            </CardHeader>
            <CardContent>
              {companyMonthlyLoading ? (
                <Skeleton className="h-[350px] w-full" />
              ) : (
                <div className="h-[350px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={companyMonthlyData || []}
                      margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="count" name="New Organizations" fill="#82ca9d" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="logins" className="mt-0">
          <Card>
            <CardHeader>
              <CardTitle>Monthly Login Activity</CardTitle>
              <CardDescription>Number of logins by month</CardDescription>
            </CardHeader>
            <CardContent>
              {loginMonthlyLoading ? (
                <Skeleton className="h-[350px] w-full" />
              ) : (
                <div className="h-[350px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={loginMonthlyData || []}
                      margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="count" name="Logins" fill="#ffc658" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="contacts" className="mt-0">
          <BusinessContactsCard />
        </TabsContent>
      </Tabs>
    </div>
  );
}