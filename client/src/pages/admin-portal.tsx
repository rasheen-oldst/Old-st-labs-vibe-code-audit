import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useQuery, useMutation } from '@tanstack/react-query';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { ShieldAlert } from 'lucide-react';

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
          <TabsTrigger value="management">User Management</TabsTrigger>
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
        
        <TabsContent value="management" className="mt-0">
          <UserManagementCard />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// User Management Card Component
function UserManagementCard() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [editingUser, setEditingUser] = useState<any>(null);
  
  interface EnrichedUser {
    id: number;
    username: string;
    firstName: string;
    lastName: string;
    email: string;
    jobTitle: string | null;
    role: string;
    companyId: number | null;
    companyName: string;
    membershipCount: number;
    lastActive: string | null;
    isLocked: boolean;
    failedLoginAttempts: number;
    lockedUntil: string | null;
    createdAt: string;
  }

  const {
    data: usersData,
    isLoading: usersLoading,
    error: usersError,
  } = useQuery<EnrichedUser[]>({
    queryKey: ['/api/admin/users'],
    staleTime: 30 * 1000, // 30 seconds
  });

  useEffect(() => {
    if (usersError) {
      toast({
        title: 'Error loading users',
        description: 'Failed to load user data.',
        variant: 'destructive',
      });
    }
  }, [usersError, toast]);

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "Never";
    const date = new Date(dateString);
    return date.toLocaleDateString();
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'administrator':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100';
      case 'user':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100';
      case 'viewer':
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-100';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>User Management</CardTitle>
          <CardDescription>
            Manage user roles, permissions, and account status
          </CardDescription>
        </CardHeader>
        <CardContent>
          {usersLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-3 font-semibold">Name</th>
                    <th className="text-left p-3 font-semibold">Email</th>
                    <th className="text-left p-3 font-semibold">Role</th>
                    <th className="text-left p-3 font-semibold">Home Organization</th>
                    <th className="text-left p-3 font-semibold">Status</th>
                    <th className="text-left p-3 font-semibold">Last Active</th>
                    <th className="text-left p-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {usersData?.map((user) => (
                    <tr 
                      key={user.id} 
                      className="border-b hover:bg-muted/50"
                      data-testid={`row-user-${user.id}`}
                    >
                      <td className="p-3">
                        <div className="font-medium" data-testid={`text-user-name-${user.id}`}>
                          {user.firstName} {user.lastName}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          @{user.username}
                        </div>
                      </td>
                      <td className="p-3 text-sm" data-testid={`text-user-email-${user.id}`}>
                        {user.email}
                      </td>
                      <td className="p-3">
                        <span 
                          className={`inline-block px-2 py-1 rounded text-xs font-semibold ${getRoleBadgeColor(user.role)}`}
                          data-testid={`badge-role-${user.id}`}
                        >
                          {user.role}
                        </span>
                      </td>
                      <td className="p-3 text-sm" data-testid={`text-company-${user.id}`}>
                        {user.companyName}
                        {user.membershipCount > 1 && (
                          <span className="ml-2 text-xs text-muted-foreground">
                            (+{user.membershipCount - 1} more)
                          </span>
                        )}
                      </td>
                      <td className="p-3">
                        {user.isLocked ? (
                          <span 
                            className="inline-block px-2 py-1 rounded text-xs font-semibold bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-100"
                            data-testid={`status-locked-${user.id}`}
                          >
                            Locked
                          </span>
                        ) : (
                          <span 
                            className="inline-block px-2 py-1 rounded text-xs font-semibold bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100"
                            data-testid={`status-active-${user.id}`}
                          >
                            Active
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-sm" data-testid={`text-last-active-${user.id}`}>
                        {formatDate(user.lastActive)}
                      </td>
                      <td className="p-3">
                        <button
                          onClick={() => setEditingUser(user)}
                          className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 text-sm font-medium"
                          data-testid={`button-edit-${user.id}`}
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {(!usersData || usersData.length === 0) && (
                <div className="text-center py-8 text-muted-foreground">
                  No users found
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {editingUser && (
        <UserEditModal
          user={editingUser}
          onClose={() => setEditingUser(null)}
        />
      )}
    </>
  );
}

// User Edit Modal Component
function UserEditModal({ user, onClose }: { user: any; onClose: () => void }) {
  const { toast } = useToast();
  const [role, setRole] = useState(user.role);
  const [companyId, setCompanyId] = useState<string>(user.companyId?.toString() || "");
  const [jobTitle, setJobTitle] = useState(user.jobTitle || "");
  const [firstName, setFirstName] = useState(user.firstName);
  const [lastName, setLastName] = useState(user.lastName);

  // Get all companies for the dropdown
  const { data: companies } = useQuery<any[]>({
    queryKey: ['/api/companies'],
    staleTime: 60 * 1000,
  });

  const updateMutation = useMutation({
    mutationFn: async (updateData: any) => {
      return await apiRequest(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        body: JSON.stringify(updateData),
        headers: { 'Content-Type': 'application/json' },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      toast({
        title: 'User updated',
        description: 'User details have been updated successfully.',
      });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: 'Update failed',
        description: error.message || 'Failed to update user.',
        variant: 'destructive',
      });
    },
  });

  const unlockMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ unlock: true }),
        headers: { 'Content-Type': 'application/json' },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      toast({
        title: 'Account unlocked',
        description: 'User account has been unlocked successfully.',
      });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: 'Unlock failed',
        description: error.message || 'Failed to unlock user account.',
        variant: 'destructive',
      });
    },
  });

  const handleSave = () => {
    const updateData: any = {
      role,
      jobTitle: jobTitle || null,
      firstName,
      lastName,
    };

    if (companyId) {
      updateData.companyId = parseInt(companyId);
    } else {
      updateData.companyId = null;
    }

    updateMutation.mutate(updateData);
  };

  const handleUnlock = () => {
    unlockMutation.mutate();
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Edit User: @{user.username}</DialogTitle>
          <DialogDescription>
            Update user details, role assignments, and account status
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="firstName">First Name</Label>
              <Input
                id="firstName"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                data-testid="input-first-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lastName">Last Name</Label>
              <Input
                id="lastName"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                data-testid="input-last-name"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="role">Role</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger id="role" data-testid="select-role">
                <SelectValue placeholder="Select a role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="administrator">Administrator</SelectItem>
                <SelectItem value="user">User</SelectItem>
                <SelectItem value="viewer">Viewer</SelectItem>
              </SelectContent>
            </Select>
            {role === 'administrator' && user.role !== 'administrator' && (
              <div className="flex items-start gap-2 p-3 bg-yellow-50 dark:bg-yellow-950 rounded-md border border-yellow-200 dark:border-yellow-800">
                <ShieldAlert className="h-4 w-4 text-yellow-600 dark:text-yellow-400 mt-0.5" />
                <p className="text-sm text-yellow-800 dark:text-yellow-200">
                  This will grant full administrator privileges to this user.
                </p>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="jobTitle">Job Title</Label>
            <Input
              id="jobTitle"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="e.g., Software Engineer"
              data-testid="input-job-title"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="company">Home Organization</Label>
            <Select value={companyId} onValueChange={setCompanyId}>
              <SelectTrigger id="company" data-testid="select-company">
                <SelectValue placeholder="Select an organization" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Unassigned</SelectItem>
                {companies?.map((company) => (
                  <SelectItem key={company.id} value={company.id.toString()}>
                    {company.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {user.isLocked && (
            <div className="space-y-2">
              <div className="flex items-start gap-2 p-3 bg-red-50 dark:bg-red-950 rounded-md border border-red-200 dark:border-red-800">
                <ShieldAlert className="h-4 w-4 text-red-600 dark:text-red-400 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-red-800 dark:text-red-200">
                    Account is locked
                  </p>
                  <p className="text-xs text-red-600 dark:text-red-300 mt-1">
                    Failed login attempts: {user.failedLoginAttempts}
                    {user.lockedUntil && (
                      <> • Locked until: {new Date(user.lockedUntil).toLocaleString()}</>
                    )}
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                onClick={handleUnlock}
                disabled={unlockMutation.isPending}
                className="w-full"
                data-testid="button-unlock"
              >
                {unlockMutation.isPending ? 'Unlocking...' : 'Unlock Account'}
              </Button>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={onClose}
            disabled={updateMutation.isPending}
            data-testid="button-cancel"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={updateMutation.isPending}
            data-testid="button-save"
          >
            {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}