import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useEffect, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { insertUserSchema } from "@shared/schema";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Eye, EyeOff, Info } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import buybillLogo from "@assets/BUYBILL_Logo-01.png";

const loginSchema = z.object({
  username: z.string().min(3, {
    message: "Please enter your email address or username.",
  }).refine((val) => {
    // Allow both email and username formats during transition
    return val.includes('@') ? z.string().email().safeParse(val).success : val.length >= 3;
  }, {
    message: "Please enter a valid email address or username.",
  }),
  password: z.string().min(6, {
    message: "Password must be at least 6 characters.",
  }),
});

// Enhanced register schema with optional token
const registerSchema = insertUserSchema.pick({
  username: true,
  password: true,
  firstName: true,
  lastName: true,
  email: true,
  role: true,
}).extend({
  confirmPassword: z.string(),
  token: z.string().optional(), // For invitation flow
  companyId: z.number().optional(), // Make companyId optional
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

type LoginFormValues = z.infer<typeof loginSchema>;
type RegisterFormValues = z.infer<typeof registerSchema>;

export default function AuthPage() {
  const { user, loginMutation, registerMutation } = useAuth();
  const [, setLocation] = useLocation();
  const search = useSearch();
  const [activeTab, setActiveTab] = useState<string>("login");
  const [invitationMode, setInvitationMode] = useState<boolean>(false);
  const [invitationToken, setInvitationToken] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState<boolean>(false);
  const [forgotPassword, setForgotPassword] = useState<boolean>(false);
  const [resetEmailSent, setResetEmailSent] = useState<boolean>(false);
  const [showUsernameReminder, setShowUsernameReminder] = useState<boolean>(false);
  const [usernameReminderSent, setUsernameReminderSent] = useState<boolean>(false);

  // Parse the URL search params to extract token if present
  useEffect(() => {
    const params = new URLSearchParams(search);
    const token = params.get("token");
    
    console.log("Auth page - search params:", search);
    console.log("Auth page - token found:", token);
    
    if (token) {
      setInvitationToken(token);
      setInvitationMode(true);
      setActiveTab("register"); // Automatically switch to register tab if token is present
      console.log("Auth page - invitation mode activated with token:", token);
    }
  }, [search]);

  // Clear form errors when switching tabs
  useEffect(() => {
    setFormError(null);
    setLoginError(null);
  }, [activeTab]);

  // Redirect if already logged in
  useEffect(() => {
    if (user) {
      setLocation("/");
    }
  }, [user, setLocation]);
  
  // Handle login errors
  useEffect(() => {
    if (loginMutation.error) {
      const errorMessage = loginMutation.error.message;
      setLoginError(errorMessage);
      
      if (errorMessage.includes('Invalid credentials')) {
        loginForm.setError('password', { 
          type: 'manual', 
          message: 'Email or password is incorrect' 
        });
      }
    }
  }, [loginMutation.error]);
  
  // Handle registration errors
  useEffect(() => {
    if (registerMutation.error) {
      const errorMessage = registerMutation.error.message;
      setFormError(errorMessage);
      
      // Set specific form errors
      if (errorMessage.includes('Username already exists')) {
        registerForm.setError('username', { 
          type: 'manual', 
          message: 'This username is already taken. Please choose another one.' 
        });
      } else if (errorMessage.includes('Email address is already in use')) {
        registerForm.setError('email', { 
          type: 'manual', 
          message: 'This email is already registered. Please use another email address.' 
        });
      }
    }
  }, [registerMutation.error]);

  // Login form
  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: "",
      password: "",
    },
  });

  // Register form
  const registerForm = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      username: "",
      password: "",
      confirmPassword: "",
      firstName: "",
      lastName: "",
      email: "",
      role: "user",
      token: invitationToken || undefined,
    },
  });

  // Update the form when invitation token changes
  useEffect(() => {
    if (invitationToken) {
      registerForm.setValue("token", invitationToken);
    }
  }, [invitationToken, registerForm]);

  // Password reset state (using regular state instead of form library)
  const [resetEmail, setResetEmail] = useState("");
  const [resetEmailError, setResetEmailError] = useState("");
  const [isResetSubmitting, setIsResetSubmitting] = useState(false);

  // Username reminder email form
  const usernameReminderForm = useForm({
    resolver: zodResolver(
      z.object({
        email: z.string().email({ message: "Please enter a valid email address" }),
      })
    ),
    defaultValues: {
      email: "",
    },
  });

  // Request password reset (using regular form submission)
  async function onRequestPasswordReset(e: React.FormEvent) {
    e.preventDefault();
    setResetEmailError("");
    
    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!resetEmail.trim()) {
      setResetEmailError("Email is required");
      return;
    }
    if (!emailRegex.test(resetEmail)) {
      setResetEmailError("Please enter a valid email address");
      return;
    }

    setIsResetSubmitting(true);
    try {
      const response = await fetch('/api/reset-password-request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: resetEmail.trim() }),
      });
      
      if (response.ok) {
        setResetEmailSent(true);
        setResetEmail("");
      } else {
        const errorData = await response.json();
        setResetEmailError(errorData.message || 'Failed to send reset email');
      }
    } catch (error) {
      console.error('Reset password request failed:', error);
      setResetEmailError('Network error. Please try again.');
    } finally {
      setIsResetSubmitting(false);
    }
  }

  // Request username reminder
  async function onRequestUsernameReminder(data: { email: string }) {
    try {
      const response = await fetch('/api/username-reminder', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });
      
      if (response.ok) {
        setUsernameReminderSent(true);
        setTimeout(() => {
          setShowUsernameReminder(false);
          setUsernameReminderSent(false);
          usernameReminderForm.reset();
        }, 3000);
      } else {
        const errorData = await response.json();
        usernameReminderForm.setError('email', { 
          type: 'manual', 
          message: errorData.message || 'Failed to send username reminder' 
        });
      }
    } catch (error) {
      console.error('Username reminder error:', error);
      usernameReminderForm.setError('email', { 
        type: 'manual', 
        message: 'An error occurred. Please try again later.' 
      });
    }
  }

  // Form submission handlers
  function onLoginSubmit(data: LoginFormValues) {
    loginMutation.mutate(data);
  }

  function onRegisterSubmit(data: RegisterFormValues) {
    const { confirmPassword, ...userData } = data;
    
    // Include the token in the request if available
    if (invitationToken) {
      userData.token = invitationToken;
    }
    
    registerMutation.mutate(userData);
  }

  return (
    <div className="min-h-screen bg-white flex flex-col md:flex-row items-center justify-center p-4">
      <div className="flex flex-col md:flex-row w-full max-w-6xl shadow-lg rounded-lg overflow-hidden border border-gray-200">
        {/* Left section - Forms */}
        <div className="w-full md:w-1/2 bg-white p-6 md:p-8">
          <div className="mb-8 flex items-center">
            <img src={buybillLogo} alt="Buybill Logo" className="h-10 mr-2" />
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6 bg-[#1E1E28]/5">
              <TabsTrigger className="data-[state=active]:bg-[#00BA5A] data-[state=active]:text-white border-0" value="login">Login</TabsTrigger>
              <TabsTrigger className="data-[state=active]:bg-[#00BA5A] data-[state=active]:text-white border-0" value="register">Register</TabsTrigger>
            </TabsList>

            <TabsContent value="login">
              <Card className="border-[#1E1E28]/10 shadow-md bg-white">
                {!forgotPassword ? (
                  <>
                    <CardHeader className="border-b border-[#1E1E28]/10 pb-6">
                      <CardTitle className="text-xl text-[#1E1E28]">Welcome back</CardTitle>
                      <CardDescription className="text-[#1E1E28]/70">
                        Login to access your business operations dashboard
                      </CardDescription>
                      
                      {loginError && (
                        <Alert className="mt-4 bg-red-50 border-red-200">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-red-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10"></circle>
                            <line x1="12" y1="8" x2="12" y2="12"></line>
                            <line x1="12" y1="16" x2="12.01" y2="16"></line>
                          </svg>
                          <AlertTitle className="text-red-700">Login Error</AlertTitle>
                          <AlertDescription className="text-red-600">
                            {loginError}
                          </AlertDescription>
                        </Alert>
                      )}
                    </CardHeader>
                    <CardContent>
                      <Form {...loginForm}>
                        <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} className="space-y-4">
                          <FormField
                            control={loginForm.control}
                            name="username"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Email</FormLabel>
                                <FormControl>
                                  <Input 
                                    type="email"
                                    placeholder="Enter your email address" 
                                    {...field} 
                                    data-testid="input-email"
                                  />
                                </FormControl>
                                <FormMessage />
                                <div className="flex justify-end mt-1">
                                  <Button 
                                    type="button" 
                                    variant="link" 
                                    className="h-auto p-0 text-sm text-gray-500 hover:text-gray-700"
                                    onClick={() => setShowUsernameReminder(true)}
                                    data-testid="link-forgot-username"
                                  >
                                    Forgot your email?
                                  </Button>
                                </div>
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={loginForm.control}
                            name="password"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Password</FormLabel>
                                <FormControl>
                                  <div className="relative">
                                    <Input 
                                      type={showPassword ? "text" : "password"} 
                                      placeholder="Enter your password" 
                                      {...field} 
                                    />
                                    <button
                                      type="button"
                                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-500"
                                      onClick={() => setShowPassword(!showPassword)}
                                    >
                                      {showPassword ? (
                                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                                      ) : (
                                        <Eye className="h-4 w-4" aria-hidden="true" />
                                      )}
                                    </button>
                                  </div>
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <div className="flex justify-end">
                            <Button 
                              type="button" 
                              variant="link" 
                              className="h-auto p-0 text-sm"
                              onClick={() => {
                                // Clear reset email state completely
                                setResetEmail("");
                                setResetEmailError("");
                                setForgotPassword(true);
                                setResetEmailSent(false);
                              }}
                            >
                              Forgot password?
                            </Button>
                          </div>
                          <Button 
                            type="submit" 
                            className="w-full bg-[#00BA5A] hover:bg-[#00BA5A]/90 text-white border-0"
                            disabled={loginMutation.isPending}
                          >
                            {loginMutation.isPending ? (
                              <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Logging in...
                              </>
                            ) : (
                              "Login"
                            )}
                          </Button>
                        </form>
                      </Form>
                    </CardContent>
                    <CardFooter className="flex justify-center text-sm">
                      <span className="text-gray-500">Don't have an account?&nbsp;</span>
                      <Button 
                        variant="link" 
                        className="pl-0 h-auto p-0 border-0"
                        onClick={() => setActiveTab("register")}
                      >
                        Register now
                      </Button>
                    </CardFooter>
                  </>
                ) : (
                  <>
                    <CardHeader>
                      <CardTitle className="text-xl">Reset Password</CardTitle>
                      <CardDescription>
                        Enter your email to receive a password reset link
                      </CardDescription>
                      
                      {resetEmailSent && (
                        <Alert className="mt-4 bg-green-50 border-green-200">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-green-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                            <polyline points="22 4 12 14.01 9 11.01"></polyline>
                          </svg>
                          <AlertTitle className="text-green-700">Email Sent</AlertTitle>
                          <AlertDescription className="text-green-600">
                            If an account exists with that email, a password reset link has been sent.
                          </AlertDescription>
                        </Alert>
                      )}
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={onRequestPasswordReset} className="space-y-4" autoComplete="off">
                          <div className="space-y-2">
                            <label htmlFor="reset-email-field" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                              Email
                            </label>
                            <Input 
                              id="reset-email-field"
                              type="email" 
                              placeholder="Enter your email address" 
                              value={resetEmail}
                              onChange={(e) => setResetEmail(e.target.value)}
                              name="reset-password-email-unique"
                              data-testid="input-reset-email"
                              autoComplete="off"
                              spellCheck={false}
                              className="w-full"
                            />
                            {resetEmailError && (
                              <p className="text-sm font-medium text-destructive">{resetEmailError}</p>
                            )}
                          </div>
                          <div className="flex flex-col space-y-2">
                            <Button 
                              type="submit" 
                              className="w-full"
                              disabled={isResetSubmitting}
                            >
                              {isResetSubmitting ? (
                                <>
                                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                  Sending...
                                </>
                              ) : (
                                "Send Reset Link"
                              )}
                            </Button>
                            <Button 
                              type="button" 
                              variant="outline" 
                              className="w-full"
                              onClick={() => {
                                setForgotPassword(false);
                                setResetEmailSent(false);
                                setResetEmail("");
                                setResetEmailError("");
                              }}
                            >
                              Back to Login
                            </Button>
                          </div>
                        </form>
                    </CardContent>
                  </>
                )}
              </Card>
            </TabsContent>

            <TabsContent value="register">
              <Card className="border-[#1E1E28]/10 shadow-md bg-white">
                <CardHeader className="border-b border-[#1E1E28]/10 pb-6">
                  <CardTitle className="text-xl text-[#1E1E28]">
                    {invitationMode ? "Accept Your Invitation" : "Create an account"}
                  </CardTitle>
                  <CardDescription className="text-[#1E1E28]/70">
                    {invitationMode 
                      ? "You've been invited to join an organization. Create your account below to get started."
                      : "Join Buybill to manage your business operations"
                    }
                  </CardDescription>
                  
                  {invitationMode && (
                    <Alert className="mt-4 bg-blue-50 border-blue-200">
                      <Info className="h-4 w-4 text-blue-600" />
                      <AlertTitle className="text-blue-700">Invitation Detected</AlertTitle>
                      <AlertDescription className="text-blue-600">
                        You're creating an account from an invitation. Your account will be automatically connected to your organization.
                      </AlertDescription>
                    </Alert>
                  )}
                  
                  {formError && (
                    <Alert className="mt-4 bg-red-50 border-red-200">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-red-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10"></circle>
                        <line x1="12" y1="8" x2="12" y2="12"></line>
                        <line x1="12" y1="16" x2="12.01" y2="16"></line>
                      </svg>
                      <AlertTitle className="text-red-700">Registration Error</AlertTitle>
                      <AlertDescription className="text-red-600">
                        {formError}
                      </AlertDescription>
                    </Alert>
                  )}
                </CardHeader>
                <CardContent>
                  <Form {...registerForm}>
                    <form onSubmit={registerForm.handleSubmit(onRegisterSubmit)} className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField
                          control={registerForm.control}
                          name="firstName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>First Name</FormLabel>
                              <FormControl>
                                <Input 
                                  placeholder="John" 
                                  {...field} 
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={registerForm.control}
                          name="lastName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Last Name</FormLabel>
                              <FormControl>
                                <Input 
                                  placeholder="Doe" 
                                  {...field} 
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                      <FormField
                        control={registerForm.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Email</FormLabel>
                            <FormControl>
                              <Input 
                                type="email" 
                                placeholder="name@example.com" 
                                {...field} 
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={registerForm.control}
                        name="username"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Username</FormLabel>
                            <FormControl>
                              <Input 
                                placeholder="Choose a username" 
                                {...field} 
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField
                          control={registerForm.control}
                          name="password"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Password</FormLabel>
                              <FormControl>
                                <div className="relative">
                                  <Input 
                                    type={showRegisterPassword ? "text" : "password"} 
                                    placeholder="Create a password" 
                                    {...field} 
                                  />
                                  <button
                                    type="button"
                                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-500"
                                    onClick={() => setShowRegisterPassword(!showRegisterPassword)}
                                  >
                                    {showRegisterPassword ? (
                                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                                    ) : (
                                      <Eye className="h-4 w-4" aria-hidden="true" />
                                    )}
                                  </button>
                                </div>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={registerForm.control}
                          name="confirmPassword"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Confirm Password</FormLabel>
                              <FormControl>
                                <Input 
                                  type="password" 
                                  placeholder="Confirm your password" 
                                  {...field} 
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                      
                      <div className="text-sm text-gray-500 text-center mt-2 mb-4">
                        Use of this service is subject to our <a href="https://www.buybill.co/terms" target="_blank" rel="noopener noreferrer" className="text-[#00BA5A] hover:underline">Terms</a> and <a href="https://www.buybill.co/privacy_policy" target="_blank" rel="noopener noreferrer" className="text-[#00BA5A] hover:underline">Privacy Policy</a>.
                      </div>
                      
                      <Button 
                        type="submit" 
                        className="w-full bg-[#00BA5A] hover:bg-[#00BA5A]/90 text-white border-0" 
                        disabled={registerMutation.isPending}
                      >
                        {registerMutation.isPending ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Creating account...
                          </>
                        ) : (
                          "Create account"
                        )}
                      </Button>
                    </form>
                  </Form>
                </CardContent>
                <CardFooter className="flex justify-center text-sm">
                  <span className="text-gray-500">Already have an account?&nbsp;</span>
                  <Button 
                    variant="link" 
                    className="pl-0 h-auto p-0 border-0"
                    onClick={() => setActiveTab("login")}
                  >
                    Login instead
                  </Button>
                </CardFooter>
              </Card>
            </TabsContent>
          </Tabs>
        </div>

        {/* Right section - Hero */}
        <div className="hidden md:block md:w-1/2 bg-[#1E1E28] p-8 text-white">
          <div className="h-full flex flex-col justify-center">
            <h2 className="text-3xl font-bold mb-4">Smart Operations for Modern Businesses</h2>
            <p className="mb-6">
              Buybill equips your organisation with proven frameworks, integrated risk controls and the help to take your business to the next level.
            </p>
            <ul className="space-y-3">
              <li className="flex items-center">
                <div className="mr-3 bg-[#00BA5A]/20 rounded-full p-1">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-[#00BA5A]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                    <polyline points="22 4 12 14.01 9 11.01"></polyline>
                  </svg>
                </div>
                <span>Operational Excellence in your pocket</span>
              </li>
              <li className="flex items-center">
                <div className="mr-3 bg-[#00BA5A]/20 rounded-full p-1">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-[#00BA5A]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                    <polyline points="22 4 12 14.01 9 11.01"></polyline>
                  </svg>
                </div>
                <span>Embed full-spectrum sustainability practices across the business</span>
              </li>
              <li className="flex items-center">
                <div className="mr-3 bg-[#00BA5A]/20 rounded-full p-1">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-[#00BA5A]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                    <polyline points="22 4 12 14.01 9 11.01"></polyline>
                  </svg>
                </div>
                <span>Just ask Susan - your AI Operations Director - for instant answers and expert guidance</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Username Reminder Dialog */}
      <Dialog open={showUsernameReminder} onOpenChange={setShowUsernameReminder}>
        <DialogContent className="sm:max-w-[425px]" data-testid="dialog-username-reminder">
          <DialogHeader>
            <DialogTitle>Username Reminder</DialogTitle>
            <DialogDescription>
              Enter your email address to receive your username
            </DialogDescription>
          </DialogHeader>

          {!usernameReminderSent ? (
            <Form {...usernameReminderForm}>
              <form onSubmit={usernameReminderForm.handleSubmit(onRequestUsernameReminder)} className="space-y-4">
                <FormField
                  control={usernameReminderForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email Address</FormLabel>
                      <FormControl>
                        <Input 
                          type="email" 
                          placeholder="Enter your email address" 
                          {...field} 
                          data-testid="input-reminder-email"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <DialogFooter>
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => {
                      setShowUsernameReminder(false);
                      usernameReminderForm.reset();
                    }}
                    data-testid="button-cancel-reminder"
                  >
                    Cancel
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={usernameReminderForm.formState.isSubmitting}
                    data-testid="button-submit-reminder"
                  >
                    {usernameReminderForm.formState.isSubmitting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Sending...
                      </>
                    ) : (
                      "Send Username"
                    )}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          ) : (
            <div className="text-center py-4">
              <Alert className="mb-4 bg-green-50 border-green-200">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-green-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                  <polyline points="22 4 12 14.01 9 11.01"></polyline>
                </svg>
                <AlertTitle className="text-green-700">Email Sent</AlertTitle>
                <AlertDescription className="text-green-600" data-testid="text-reminder-success">
                  If a username is associated with that email address, it has been sent to you.
                </AlertDescription>
              </Alert>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
