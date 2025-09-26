import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useAuth } from "@/hooks/use-auth";
import { useOrganizations } from "@/hooks/use-organizations";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useLocation } from "wouter";

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { X, Check, UserPlus, Lock, Mail, Eye, Pencil, Trash, Copy, Bell, Settings as SettingsIcon } from "lucide-react";
import { Link } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { User } from "@shared/schema";

// Form validation schema for adding a new user
const addUserSchema = z.object({
  email: z
    .string()
    .email("Please enter a valid email address"),
  firstName: z
    .string()
    .min(2, "First name must be at least 2 characters"),
  lastName: z
    .string()
    .min(2, "Last name must be at least 2 characters"),
  jobTitle: z
    .string()
    .optional(),
  role: z.enum(["administrator", "user", "viewer"], {
    required_error: "Please select a role for the user",
  }),
});

// Form validation schema for updating a user's information
const updateUserSchema = z.object({
  firstName: z.string().min(2, "First name must be at least 2 characters"),
  lastName: z.string().min(2, "Last name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  jobTitle: z.string().optional(),
  role: z.enum(["administrator", "user", "viewer"], {
    required_error: "Please select a role for the user",
  }),
});

// Form validation schema for changing password
const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[!@#$%^&*(),.?":{}|<>]/, "Password must contain at least one special character"),
  confirmPassword: z.string().min(1, "Password confirmation is required"),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "New passwords do not match",
  path: ["confirmPassword"],
});

// Form validation schema for notification preferences
const notificationPreferencesSchema = z.object({
  emailNotificationFrequency: z.enum(["daily", "weekly", "monthly"]),
  systemNotificationsEnabled: z.boolean(),
  educationalEmailsEnabled: z.boolean(),
  marketingEmailsEnabled: z.boolean(),
});

type AddUserFormValues = z.infer<typeof addUserSchema>;
type UpdateUserFormValues = z.infer<typeof updateUserSchema>;
type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;
type NotificationPreferencesFormValues = z.infer<typeof notificationPreferencesSchema>;

export default function Settings() {
  const { user } = useAuth();
  const { currentOrgId, userOrganizations } = useOrganizations();
  const { toast } = useToast();
  const [location, navigate] = useLocation();
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [editUserOpen, setEditUserOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [setupLinkModalOpen, setSetupLinkModalOpen] = useState(false);
  const [setupLink, setSetupLink] = useState<string>("");
  
  // Get the user's role in the current organization
  const currentOrgRole = userOrganizations.find(org => org.id === currentOrgId)?.role;
  
  // Check if user can manage other users (must be admin in current org)
  const canManageUsers = currentOrgRole === "administrator";
  
  // Get tab from URL params or set default
  const urlParams = new URLSearchParams(location.split('?')[1] || '');
  const urlTab = urlParams.get('tab');
  const [activeTab, setActiveTab] = useState(urlTab || (canManageUsers ? "users" : "account"));
  
  const handleTabChange = (value: string) => {
    setActiveTab(value);
    const newUrl = `/settings?tab=${value}`;
    navigate(newUrl);
  };
  
  // Update active tab when URL changes
  useEffect(() => {
    const urlParams = new URLSearchParams(location.split('?')[1] || '');
    const urlTab = urlParams.get('tab');
    if (urlTab && urlTab !== activeTab) {
      setActiveTab(urlTab);
    }
  }, [location, activeTab]);

  // Fetch users for the current organization
  const { data: users, isLoading, refetch: refetchUsers } = useQuery<User[]>({
    queryKey: ["/api/users", currentOrgId],
    enabled: !!currentOrgId,
    queryFn: async () => {
      const res = await fetch("/api/users");
      if (!res.ok) throw new Error("Failed to fetch users");
      
      // Filter out any null or undefined users that might come from the API
      // This ensures we only display valid user accounts
      const userData = await res.json();
      return Array.isArray(userData) ? userData.filter(user => user !== null && user !== undefined) : [];
    },
    staleTime: 0, // Always refetch to get fresh data
    gcTime: 0,    // Don't cache the data
  });

  // Form for adding a new user
  const addUserForm = useForm<AddUserFormValues>({
    resolver: zodResolver(addUserSchema),
    defaultValues: {
      email: "",
      firstName: "",
      lastName: "",
      jobTitle: "",
      role: "user",
    },
  });

  // Form for updating user information
  const updateUserForm = useForm<UpdateUserFormValues>({
    resolver: zodResolver(updateUserSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      jobTitle: "",
      role: "user",
    },
  });

  // Initialize the edit user form with selected user data
  const handleEditUser = (user: User) => {
    setSelectedUser(user);
    updateUserForm.reset({
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      jobTitle: user.jobTitle || "",
      role: user.role as "administrator" | "user" | "viewer",
    });
    setEditUserOpen(true);
  };

  // Mutation for adding a new user
  const addUserMutation = useMutation({
    mutationFn: async (data: AddUserFormValues) => {
      const res = await apiRequest("POST", "/api/users", data);
      return res.json();
    },
    onSuccess: async (data) => {
      // Force complete cache refresh
      queryClient.removeQueries({ queryKey: ["/api/users", currentOrgId] });
      queryClient.invalidateQueries({ queryKey: ["/api/users", currentOrgId] });
      
      // Explicitly refetch the users data
      await refetchUsers();
      
      if (data.invitationSent) {
        toast({
          title: "User invited successfully",
          description: "An invitation email has been sent to the user",
        });
      } else {
        // Show setup link if email failed
        toast({
          title: "User created - Email failed",
          description: "Copy the setup link below and send it to the user manually",
          variant: "destructive",
        });
        
        // Store the login credentials to show in a modal 
        setSetupLink(`Username: ${data.username}\nPassword: ${data.temporaryPassword}\nLogin at: ${data.loginLink}`);
        setSetupLinkModalOpen(true);
      }
      
      setAddUserOpen(false);
      addUserForm.reset();
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to add user",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Mutation for updating a user's information
  const updateUserMutation = useMutation({
    mutationFn: async (data: UpdateUserFormValues) => {
      if (!selectedUser) return null;
      
      // If the current user is not an admin in this org, remove the role field to prevent unauthorized changes
      const updateData = {...data};
      if (currentOrgRole !== "administrator") {
        // Use object destructuring to create a new object without the role property
        const { role, ...filteredData } = updateData;
        const res = await apiRequest("PATCH", `/api/users/${selectedUser.id}`, filteredData);
        return res.json();
      }
      
      const res = await apiRequest("PATCH", `/api/users/${selectedUser.id}`, updateData);
      return res.json();
    },
    onSuccess: async (updatedUser) => {
      // Force complete cache refresh
      queryClient.removeQueries({ queryKey: ["/api/users", currentOrgId] });
      queryClient.invalidateQueries({ queryKey: ["/api/users", currentOrgId] });
      
      // If current user updated their own profile, refresh user data
      if (user?.id === selectedUser?.id) {
        queryClient.invalidateQueries({ queryKey: ["/api/user"] });
        queryClient.refetchQueries({ queryKey: ["/api/user"] });
      }
      
      // Explicitly refetch the users data
      await refetchUsers();
      
      toast({
        title: "User updated",
        description: `User information has been updated successfully`,
      });
      
      setEditUserOpen(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update user",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Mutation for deleting a user
  const deleteUserMutation = useMutation({
    mutationFn: async (userId: number) => {
      await apiRequest("DELETE", `/api/users/${userId}`);
    },
    onSuccess: async () => {
      // Force complete cache refresh with multiple methods
      queryClient.removeQueries({ queryKey: ["/api/users", currentOrgId] });
      queryClient.invalidateQueries({ queryKey: ["/api/users", currentOrgId] });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      
      // Explicitly refetch the users data
      await refetchUsers();
      
      toast({
        title: "User deleted",
        description: "The user has been removed from the system",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to delete user",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Handle add user form submission
  const onAddUserSubmit = (data: AddUserFormValues) => {
    addUserMutation.mutate(data);
  };

  // Handle update user form submission
  const onUpdateUserSubmit = (data: UpdateUserFormValues) => {
    if (!selectedUser) return;
    
    // Check if this would remove the last administrator in this organization
    if (
      selectedUser.role === "administrator" && 
      data.role !== "administrator" && 
      users && 
      users.filter(u => u.role === "administrator").length <= 1
    ) {
      toast({
        title: "Cannot update role",
        description: "There must be at least one administrator in the system",
        variant: "destructive",
      });
      return;
    }
    
    updateUserMutation.mutate(data);
  };

  // Handle user deletion
  const handleDeleteUser = (userId: number, userRole: string) => {
    // Prevent deleting yourself
    if (userId === user?.id) {
      toast({
        title: "Cannot delete yourself",
        description: "You cannot delete your own account",
        variant: "destructive",
      });
      return;
    }
    
    // Prevent deleting the last administrator
    if (
      userRole === "administrator" && 
      users && 
      users.filter(u => u.role === "administrator").length <= 1
    ) {
      toast({
        title: "Cannot delete user",
        description: "There must be at least one administrator in the system",
        variant: "destructive",
      });
      return;
    }
    
    if (confirm("Are you sure you want to delete this user? This action cannot be undone.")) {
      deleteUserMutation.mutate(userId);
    }
  };

  // User role badge component
  const RoleBadge = ({ role }: { role: string }) => {
    const variants = {
      administrator: "bg-blue-100 text-blue-800 border-blue-200",
      user: "bg-green-100 text-green-800 border-green-200",
      viewer: "bg-purple-100 text-purple-800 border-purple-200",
    };
    
    const variant = role === "administrator" 
      ? variants.administrator 
      : role === "user" 
        ? variants.user 
        : variants.viewer;
        
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${variant}`}>
        {role === "administrator" ? "Administrator" : role === "user" ? "User" : "Viewer"}
      </span>
    );
  };


  // Billing Section component
  function BillingSection() {
    const [isLoadingPortal, setIsLoadingPortal] = useState(false);
    const { toast } = useToast();
    
    // Fetch subscription status for current organization
    const { data: subscriptionData, isLoading: isLoadingSubscription } = useQuery({
      queryKey: ["/api/stripe/subscription-details", currentOrgId],
      enabled: !!user && !!currentOrgId,
    });

    // Fetch AI usage data for current organization
    const { data: aiUsage } = useQuery({
      queryKey: ["/api/ai-usage", currentOrgId],
      enabled: !!user && !!currentOrgId,
    });

    const handleOpenPortal = async () => {
      setIsLoadingPortal(true);
      try {
        const response = await fetch('/api/stripe/create-portal-session', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
        });
        
        const data = await response.json();
        
        if (response.ok) {
          window.open(data.url, '_blank');
        } else {
          console.error('Error creating portal session:', data.error);
          toast({
            title: "Error",
            description: "Failed to open billing portal. Please try again.",
            variant: "destructive",
          });
        }
      } catch (error) {
        console.error('Error:', error);
        toast({
          title: "Error", 
          description: "An error occurred. Please try again.",
          variant: "destructive",
        });
      } finally {
        setIsLoadingPortal(false);
      }
    };

    if (isLoadingSubscription) {
      return (
        <div className="space-y-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      );
    }

    const hasActiveSubscription = (subscriptionData as any)?.hasActiveSubscription || false;
    const subscription = (subscriptionData as any)?.subscription || null;
    const aiUsageCount = (aiUsage as any)?.currentMonth?.count || 0;

    return (
      <div className="space-y-6">
        {/* Current Plan Status */}
        <div className="border rounded-lg p-4 bg-gray-50">
          <h4 className="font-semibold text-gray-900 mb-2">Current Plan</h4>
          <div className="flex items-center justify-between">
            <div>
              {hasActiveSubscription ? (
                <>
                  <p className="text-sm text-gray-600">
                    You are currently on the <strong>Boost Plan</strong>
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    Unlimited AI interactions • All premium features included
                  </p>
                  {subscription && (
                    <p className="text-xs text-gray-500 mt-1">
                      {subscription.plan.currency.toUpperCase()} {(subscription.plan.amount / 100).toFixed(2)} 
                      per {subscription.plan.interval} • Status: {
                        subscription.status === 'active' ? 'Active' :
                        subscription.status === 'incomplete' ? 'Active (Payment Processed)' :
                        subscription.status === 'trialing' ? 'Trial Period' :
                        subscription.status === 'past_due' ? 'Payment Due' :
                        subscription.status === 'canceled' ? 'Cancelled' :
                        subscription.status === 'unpaid' ? 'Payment Required' :
                        'Active'
                      }
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className="text-sm text-gray-600">
                    You are currently on the <strong>Free Plan</strong>
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    {aiUsageCount} of 10 lifetime AI interactions used • Basic features included
                  </p>
                </>
              )}
            </div>
            {!hasActiveSubscription && (
              <Link href="/upgrade">
                <Button variant="outline" size="sm">
                  Upgrade to Boost
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* Subscription Management */}
        {hasActiveSubscription ? (
          <div className="border rounded-lg p-4">
            <h4 className="font-semibold text-gray-900 mb-2">Manage Subscription</h4>
            <p className="text-sm text-gray-600 mb-4">
              Access your Stripe customer portal to manage your billing information, 
              download invoices, update payment methods, and cancel your subscription.
            </p>
            <Button 
              variant="outline" 
              onClick={handleOpenPortal}
              disabled={isLoadingPortal}
              className="w-full sm:w-auto"
            >
              {isLoadingPortal ? 'Opening Portal...' : 'Open Billing Portal'}
            </Button>
          </div>
        ) : (
          <div className="border rounded-lg p-4">
            <h4 className="font-semibold text-gray-900 mb-2">Available Plans</h4>
            <p className="text-sm text-gray-600 mb-4">
              Unlock unlimited AI interactions and premium business operations features with our Boost Plan.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="border rounded-md p-3 bg-blue-50">
                <div className="font-medium text-blue-900">Monthly Plan</div>
                <div className="text-2xl font-bold text-blue-600">£20</div>
                <div className="text-sm text-blue-700">per month</div>
              </div>
              <div className="border rounded-md p-3 bg-purple-50">
                <div className="font-medium text-purple-900">Annual Plan</div>
                <div className="text-2xl font-bold text-purple-600">£200</div>
                <div className="text-sm text-purple-700">per year • Save £40</div>
              </div>
            </div>
            <Link href="/upgrade">
              <Button className="w-full mt-4 bg-blue-600 hover:bg-blue-700">
                Upgrade Now
              </Button>
            </Link>
          </div>
        )}

        {/* Support Information */}
        <div className="border rounded-lg p-4 bg-blue-50 border-blue-200">
          <h4 className="font-semibold text-blue-900 mb-2">Need Help?</h4>
          <p className="text-sm text-blue-700 mb-3">
            If you have any questions about billing or need assistance with your subscription, 
            our support team is here to help.
          </p>
          <a href="mailto:dan@buybill.co?subject=Billing%20Support">
            <Button 
              variant="outline" 
              size="sm"
              className="border-blue-300 text-blue-700 hover:bg-blue-100"
            >
              Contact Support
            </Button>
          </a>
        </div>
      </div>
    );
  }

  // Change Password Form component
  function ChangePasswordForm() {
    const { toast } = useToast();
    const [isChangingPassword, setIsChangingPassword] = useState(false);
    
    // Form for changing password
    const changePasswordForm = useForm<ChangePasswordFormValues>({
      resolver: zodResolver(changePasswordSchema),
      defaultValues: {
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      },
    });
    
    // Mutation for changing password
    const changePasswordMutation = useMutation({
      mutationFn: async (data: ChangePasswordFormValues) => {
        const res = await apiRequest("POST", "/api/change-password", {
          currentPassword: data.currentPassword,
          newPassword: data.newPassword,
        });
        return res.json();
      },
      onSuccess: () => {
        toast({
          title: "Password updated",
          description: "Your password has been changed successfully",
        });
        changePasswordForm.reset();
      },
      onError: (error: Error) => {
        toast({
          title: "Failed to change password",
          description: error.message,
          variant: "destructive",
        });
      },
    });
    
    // Handle password change form submission
    const onChangePasswordSubmit = (data: ChangePasswordFormValues) => {
      setIsChangingPassword(true);
      changePasswordMutation.mutate(data, {
        onSettled: () => {
          setIsChangingPassword(false);
        }
      });
    };
    
    return (
      <Form {...changePasswordForm}>
        <form onSubmit={changePasswordForm.handleSubmit(onChangePasswordSubmit)} className="space-y-4">
          <FormField
            control={changePasswordForm.control}
            name="currentPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Current Password</FormLabel>
                <FormControl>
                  <Input type="password" placeholder="Enter your current password" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={changePasswordForm.control}
            name="newPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>New Password</FormLabel>
                <FormControl>
                  <Input type="password" placeholder="Enter your new password" {...field} />
                </FormControl>
                <p className="text-xs text-gray-500 mt-1">
                  Must be at least 8 characters and include at least one special character (!@#$%^&*...)
                </p>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={changePasswordForm.control}
            name="confirmPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Confirm New Password</FormLabel>
                <FormControl>
                  <Input type="password" placeholder="Confirm your new password" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button 
            type="submit" 
            className="w-full"
            disabled={isChangingPassword || changePasswordMutation.isPending}
          >
            {isChangingPassword ? "Updating Password..." : "Change Password"}
          </Button>
        </form>
      </Form>
    );
  }

  // Notification Preferences Section component
  function NotificationSection() {
    const { toast } = useToast();
    const [isUpdating, setIsUpdating] = useState(false);
    
    // Fetch current notification preferences for organization
    const { data: notificationPrefs, isLoading: isLoadingPrefs } = useQuery({
      queryKey: ["/api/notification-preferences", currentOrgId],
      enabled: !!user && !!currentOrgId,
    });
    
    // Form for notification preferences
    const notificationForm = useForm<NotificationPreferencesFormValues>({
      resolver: zodResolver(notificationPreferencesSchema),
      defaultValues: {
        emailNotificationFrequency: "monthly",
        systemNotificationsEnabled: true,
        educationalEmailsEnabled: true,
        marketingEmailsEnabled: false,
      },
    });
    
    // Update form when data loads
    useEffect(() => {
      if (notificationPrefs) {
        const prefs = notificationPrefs as any;
        notificationForm.reset({
          emailNotificationFrequency: prefs.emailNotificationFrequency || "monthly",
          systemNotificationsEnabled: prefs.systemNotificationsEnabled !== false,
          educationalEmailsEnabled: prefs.educationalEmailsEnabled !== false,
          marketingEmailsEnabled: prefs.marketingEmailsEnabled === true,
        });
      }
    }, [notificationPrefs, notificationForm]);
    
    // Mutation for updating notification preferences
    const updateNotificationMutation = useMutation({
      mutationFn: async (data: NotificationPreferencesFormValues) => {
        const res = await apiRequest("PATCH", "/api/notification-preferences", data);
        return res.json();
      },
      onSuccess: () => {
        toast({
          title: "Notification preferences updated",
          description: "Your email notification settings have been saved successfully",
        });
        queryClient.invalidateQueries({ queryKey: ["/api/notification-preferences", currentOrgId] });
      },
      onError: (error: Error) => {
        toast({
          title: "Failed to update preferences",
          description: error.message,
          variant: "destructive",
        });
      },
    });

    // Mutation for testing notification email
    const testNotificationMutation = useMutation({
      mutationFn: async () => {
        const res = await apiRequest("POST", "/api/notifications/test", {});
        return res.json();
      },
      onSuccess: (data) => {
        toast({
          title: "Test notification sent!",
          description: `A test email was sent to ${data.emailAddress}. Check your inbox.`,
        });
      },
      onError: (error: Error) => {
        toast({
          title: "Failed to send test notification",
          description: error.message,
          variant: "destructive",
        });
      },
    });
    
    const onNotificationSubmit = (data: NotificationPreferencesFormValues) => {
      setIsUpdating(true);
      updateNotificationMutation.mutate(data, {
        onSettled: () => {
          setIsUpdating(false);
        }
      });
    };
    
    if (isLoadingPrefs) {
      return (
        <div className="space-y-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      );
    }
    
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              <CardTitle>Email Notification Preferences</CardTitle>
            </div>
            <CardDescription>
              Manage how frequently you receive system alerts, educational content, and business insights
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...notificationForm}>
              <form onSubmit={notificationForm.handleSubmit(onNotificationSubmit)} className="space-y-6">
                {/* Email Frequency */}
                <FormField
                  control={notificationForm.control}
                  name="emailNotificationFrequency"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email Frequency</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select frequency" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="daily">Daily - Get daily updates about your business</SelectItem>
                          <SelectItem value="weekly">Weekly - Get weekly summaries and insights</SelectItem>
                          <SelectItem value="monthly">Monthly - Get monthly reports and important alerts only</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="space-y-4">
                  <h4 className="font-medium">Notification Types</h4>
                  
                  {/* System Notifications */}
                  <FormField
                    control={notificationForm.control}
                    name="systemNotificationsEnabled"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base font-medium">
                            System Notifications (Required)
                          </FormLabel>
                          <p className="text-sm text-muted-foreground">
                            Critical alerts about overdue insurances, expiring contracts, compliance issues, and account status updates
                          </p>
                        </div>
                        <FormControl>
                          <Checkbox
                            checked={true}
                            disabled={true}
                            className="disabled:opacity-50"
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  
                  {/* Educational Emails */}
                  <FormField
                    control={notificationForm.control}
                    name="educationalEmailsEnabled"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base font-medium">
                            Educational Content & Business Insights
                          </FormLabel>
                          <p className="text-sm text-muted-foreground">
                            Business maturity suggestions, growth opportunities, compliance best practices, and industry insights
                          </p>
                        </div>
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  
                  {/* Marketing Emails */}
                  <FormField
                    control={notificationForm.control}
                    name="marketingEmailsEnabled"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base font-medium">
                            Product Updates & Feature Announcements
                          </FormLabel>
                          <p className="text-sm text-muted-foreground">
                            New feature releases, product updates, and promotional content about Buybill services
                          </p>
                        </div>
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>
                
                <div className="flex gap-3">
                  <Button 
                    type="submit" 
                    disabled={isUpdating || updateNotificationMutation.isPending}
                    className="flex-1"
                  >
                    {isUpdating ? "Saving..." : "Save Preferences"}
                  </Button>
                  <Button 
                    type="button" 
                    variant="outline"
                    onClick={() => testNotificationMutation.mutate()}
                    disabled={testNotificationMutation.isPending}
                  >
                    {testNotificationMutation.isPending ? "Sending..." : "Send Test Email"}
                  </Button>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>
        
        {/* Help Section */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">About Email Notifications</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 text-sm">
              <div>
                <h4 className="font-medium text-blue-900 mb-2">System Notifications Include:</h4>
                <ul className="space-y-1 text-gray-600 ml-4">
                  <li>• Insurance certificates expiring within 30 days</li>
                  <li>• Overdue contract renewals and action items</li>
                  <li>• Supply chain partner compliance status changes</li>
                  <li>• Account billing and subscription updates</li>
                </ul>
              </div>
              <div>
                <h4 className="font-medium text-green-900 mb-2">Educational Content Includes:</h4>
                <ul className="space-y-1 text-gray-600 ml-4">
                  <li>• Personalized business maturity improvement suggestions</li>
                  <li>• Industry-specific compliance guidance and best practices</li>
                  <li>• Sustainability and carbon reduction opportunities</li>
                  <li>• Supply chain optimization recommendations</li>
                </ul>
              </div>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <p className="text-sm text-blue-700">
                <strong>Note:</strong> System notifications are required and sent at least monthly to ensure you don't miss critical business requirements. 
                All emails include direct links to relevant sections in your Buybill dashboard for quick action.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings & Account</h1>
          <p className="text-muted-foreground">
            Manage your settings and user permissions
          </p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-4">
        <TabsList>
          {canManageUsers ? (
            <TabsTrigger value="users">User Management</TabsTrigger>
          ) : (
            <TabsTrigger value="users" disabled className="opacity-50 cursor-not-allowed">User Management</TabsTrigger>
          )}
          <TabsTrigger value="account">Password</TabsTrigger>
          <TabsTrigger value="billing">Billing & Subscription</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="space-y-4">
          {!canManageUsers ? (
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-col items-center justify-center py-8">
                  <Lock className="w-12 h-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold text-muted-foreground mb-2">Access Restricted</h3>
                  <p className="text-sm text-muted-foreground text-center max-w-md">
                    Only administrators can manage users. Contact your administrator for assistance.
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>User Management</CardTitle>
                <CardDescription>
                  Manage users and their permissions in your organization
                </CardDescription>
              </div>
              <Dialog open={addUserOpen} onOpenChange={setAddUserOpen}>
                <DialogTrigger asChild>
                  <Button className="gap-2">
                    <UserPlus className="h-4 w-4" />
                    <span>Add User</span>
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add New User</DialogTitle>
                    <DialogDescription>
                      The user will receive an email invitation to join your organization.
                    </DialogDescription>
                  </DialogHeader>
                  <Form {...addUserForm}>
                    <form onSubmit={addUserForm.handleSubmit(onAddUserSubmit)} className="space-y-4">
                      <FormField
                        control={addUserForm.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Email</FormLabel>
                            <FormControl>
                              <Input placeholder="user@example.com" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <div className="grid grid-cols-2 gap-4">
                        <FormField
                          control={addUserForm.control}
                          name="firstName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>First Name</FormLabel>
                              <FormControl>
                                <Input placeholder="John" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={addUserForm.control}
                          name="lastName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Last Name</FormLabel>
                              <FormControl>
                                <Input placeholder="Doe" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                      <FormField
                        control={addUserForm.control}
                        name="jobTitle"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Job Title</FormLabel>
                            <FormControl>
                              <Input placeholder="Operations Manager" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={addUserForm.control}
                        name="role"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Role</FormLabel>
                            <FormControl>
                              <Select
                                onValueChange={field.onChange}
                                defaultValue={field.value}
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder="Select a role" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="administrator">Administrator</SelectItem>
                                  <SelectItem value="user">User</SelectItem>
                                  <SelectItem value="viewer">Viewer</SelectItem>
                                </SelectContent>
                              </Select>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <DialogFooter>
                        <Button 
                          variant="outline" 
                          type="button" 
                          onClick={() => setAddUserOpen(false)}
                        >
                          Cancel
                        </Button>
                        <Button 
                          type="submit" 
                          disabled={addUserMutation.isPending}
                        >
                          {addUserMutation.isPending ? "Adding..." : "Add User"}
                        </Button>
                      </DialogFooter>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
              
              {/* Setup Link Modal */}
              <Dialog open={setupLinkModalOpen} onOpenChange={setSetupLinkModalOpen}>
                <DialogContent className="max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>Share User Login Credentials</DialogTitle>
                    <DialogDescription>
                      The credentials email failed to send. Please copy the login details below and share them with the new user manually.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="p-4 bg-muted rounded-lg">
                      <p className="text-sm font-medium mb-2">Login Credentials:</p>
                      <div className="flex items-center gap-2">
                        <textarea
                          readOnly
                          value={setupLink}
                          className="w-full p-3 font-mono text-sm bg-white border rounded resize-none"
                          rows={3}
                        />
                        <Button
                          size="sm"
                          onClick={() => {
                            navigator.clipboard.writeText(setupLink);
                            toast({
                              title: "Copied to clipboard",
                              description: "The login credentials have been copied to your clipboard",
                            });
                          }}
                        >
                          Copy
                        </Button>
                      </div>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      <p>Instructions to share with the user:</p>
                      <ol className="list-decimal list-inside mt-2 space-y-1">
                        <li>Go to the login page using the provided link</li>
                        <li>Use the username and password above to log in</li>
                        <li>Change your password immediately after first login</li>
                        <li>Contact your administrator if you need help</li>
                      </ol>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button onClick={() => setSetupLinkModalOpen(false)}>
                      Close
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="flex items-center space-x-4">
                      <Skeleton className="h-12 w-12 rounded-full" />
                      <div className="space-y-2">
                        <Skeleton className="h-4 w-[250px]" />
                        <Skeleton className="h-4 w-[200px]" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>User</TableHead>
                        <TableHead>Job Title</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {users && users.length > 0 ? (
                        users.map((user) => (
                          <TableRow key={user.id}>
                            <TableCell className="flex items-center space-x-3">
                              <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-white font-medium">
                                {`${user.firstName?.charAt(0) || ''}${user.lastName?.charAt(0) || ''}`}
                              </div>
                              <div>
                                <div className="font-medium">{user.firstName} {user.lastName}</div>
                                <div className="text-sm text-muted-foreground">{user.email}</div>
                              </div>
                            </TableCell>
                            <TableCell>
                              {user.jobTitle || <span className="text-muted-foreground text-sm italic">Not specified</span>}
                            </TableCell>
                            <TableCell>
                              <RoleBadge role={user.role} />
                            </TableCell>
                            <TableCell>
                              {/* Use failedLoginAttempts as a proxy for activation status
                                  Users with login attempts have logged in at least once */}
                              {user.failedLoginAttempts !== null ? (
                                <Badge className="bg-green-100 text-green-800 border-green-200">
                                  <Check className="mr-1 h-3 w-3" /> Active
                                </Badge>
                              ) : (
                                <Badge className="bg-amber-100 text-amber-800 border-amber-200">
                                  <Mail className="mr-1 h-3 w-3" /> Invited
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end space-x-2">
                                <Button 
                                  variant="ghost" 
                                  size="icon"
                                  title="Edit user"
                                  onClick={() => handleEditUser(user)}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button 
                                  variant="ghost" 
                                  size="icon"
                                  title="Delete user"
                                  onClick={() => handleDeleteUser(user.id, user.role)}
                                  disabled={deleteUserMutation.isPending}
                                >
                                  <Trash className="h-4 w-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                            No users found. Add users to get started.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
            <CardFooter className="flex justify-between border-t px-6 py-4">
              <div className="text-sm text-muted-foreground">
                {users ? `Showing ${users.length} users` : "Loading users..."}
              </div>
            </CardFooter>
          </Card>
          )}
        </TabsContent>

        <TabsContent value="account" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Change Password</CardTitle>
              <CardDescription>
                Update your password to keep your account secure
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ChangePasswordForm />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="billing" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Billing & Subscription</CardTitle>
              <CardDescription>
                Manage your subscription and billing information
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <BillingSection />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-4">
          <NotificationSection />
        </TabsContent>
      </Tabs>

      {/* Edit User Dialog */}
      <Dialog open={editUserOpen} onOpenChange={setEditUserOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>
              Update information for {selectedUser?.firstName} {selectedUser?.lastName}
            </DialogDescription>
          </DialogHeader>
          <Form {...updateUserForm}>
            <form onSubmit={updateUserForm.handleSubmit(onUpdateUserSubmit)} className="space-y-4">
              <FormField
                control={updateUserForm.control}
                name="firstName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>First Name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={updateUserForm.control}
                name="lastName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Last Name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={updateUserForm.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input {...field} type="email" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={updateUserForm.control}
                name="jobTitle"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Job Title</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {/* Only show role field for administrators in current org */}
              {currentOrgRole === "administrator" && (
                <>
                  <FormField
                    control={updateUserForm.control}
                    name="role"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Role</FormLabel>
                        <FormControl>
                          <Select
                            onValueChange={field.onChange}
                            defaultValue={field.value}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select a role" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="administrator">Administrator</SelectItem>
                              <SelectItem value="user">User</SelectItem>
                              <SelectItem value="viewer">Viewer</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="space-y-2">
                    <h4 className="font-medium text-sm">Role permissions:</h4>
                    <div className="grid gap-2">
                      <div className="flex items-center gap-2 text-sm">
                        <Badge className="bg-blue-100 text-blue-800">Administrator</Badge>
                        <span>Can add, edit, delete all data and manage users</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <Badge className="bg-green-100 text-green-800">User</Badge>
                        <span>Can view and edit data but cannot manage users</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <Badge className="bg-purple-100 text-purple-800">Viewer</Badge>
                        <span>Can only view data, cannot make changes</span>
                      </div>
                    </div>
                  </div>
                </>
              )}
              <DialogFooter>
                <Button 
                  variant="outline" 
                  type="button" 
                  onClick={() => setEditUserOpen(false)}
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={updateUserMutation.isPending}
                >
                  {updateUserMutation.isPending ? "Updating..." : "Update User"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}