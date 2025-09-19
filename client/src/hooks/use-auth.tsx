import { createContext, ReactNode, useContext, useState, useEffect } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
  UseMutationResult
} from "@tanstack/react-query";
import { User as SelectUser, InsertUser } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { useOrganizations, type Organization } from "@/hooks/use-organizations";

type LoginData = {
  username: string;
  password: string;
};

type AuthContextType = {
  user: SelectUser | null;
  isLoading: boolean;
  error: Error | null;
  loginMutation: UseMutationResult<any, Error, LoginData>;
  logoutMutation: UseMutationResult<any, Error, void>;
  registerMutation: UseMutationResult<any, Error, InsertUser>;
  needsOrganizationSelection: boolean;
  setOrganizationSelected: () => void;
};

export const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [needsOrganizationSelection, setNeedsOrganizationSelection] = useState(false);
  
  // User data query
  const {
    data: user,
    error,
    isLoading,
  } = useQuery({
    queryKey: ["/api/user"],
    queryFn: async () => {
      try {
        const response = await fetch("/api/user", {
          credentials: "include",
        });
        
        if (response.status === 401) {
          return null;
        }
        
        if (!response.ok) {
          throw new Error("Failed to fetch user data");
        }
        
        return await response.json();
      } catch (error) {
        console.error("Auth fetch error:", error);
        return null;
      }
    },
  });

  // Login mutation
  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginData) => {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(credentials),
        credentials: "include",
      });

      if (!response.ok) {
        try {
          const errorData = await response.json();
          throw new Error(errorData.message || "Login failed");
        } catch (jsonError) {
          // If we can't parse the error as JSON, use the status text
          throw new Error(`Login failed: ${response.statusText || 'Unknown error'}`);
        }
      }

      try {
        return await response.json();
      } catch (jsonError) {
        console.error("Error parsing login response:", jsonError);
        throw new Error("Login succeeded but there was an error parsing the response");
      }
    },
    onSuccess: async (userData) => {
      queryClient.setQueryData(["/api/user"], userData);
      
      // Check if user has multiple organizations
      try {
        const orgsResponse = await fetch("/api/me/orgs", { credentials: "include" });
        if (orgsResponse.ok) {
          const orgs = await orgsResponse.json();
          if (orgs.length > 1) {
            setNeedsOrganizationSelection(true);
            return; // Don't show success toast yet, wait for org selection
          }
        }
      } catch (error) {
        console.error("Error checking user organizations:", error);
      }
      
      toast({
        title: "Login successful",
        description: `Welcome back, ${userData.firstName}!`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Login failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Register mutation
  const registerMutation = useMutation({
    mutationFn: async (userData: InsertUser) => {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(userData),
        credentials: "include",
      });

      if (!response.ok) {
        try {
          const errorData = await response.json();
          throw new Error(errorData.message || "Registration failed");
        } catch (jsonError) {
          // If we can't parse the error as JSON, use the status text
          throw new Error(`Registration failed: ${response.statusText || 'Unknown error'}`);
        }
      }

      try {
        return await response.json();
      } catch (jsonError) {
        console.error("Error parsing registration response:", jsonError);
        throw new Error("Registration succeeded but there was an error parsing the response");
      }
    },
    onSuccess: async (userData) => {
      queryClient.setQueryData(["/api/user"], userData);
      
      // Check if user has multiple organizations (after invitation or joining)
      try {
        const orgsResponse = await fetch("/api/me/orgs", { credentials: "include" });
        if (orgsResponse.ok) {
          const orgs = await orgsResponse.json();
          if (orgs.length > 1) {
            setNeedsOrganizationSelection(true);
            return; // Don't show success toast yet, wait for org selection
          }
        }
      } catch (error) {
        console.error("Error checking user organizations:", error);
      }
      
      toast({
        title: "Registration successful",
        description: `Welcome, ${userData.firstName}!`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Registration failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Logout mutation
  const logoutMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/logout", {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Logout failed");
      }
      
      // The server returns 200 OK status code without a JSON body
      return;
    },
    onSuccess: () => {
      // Cancel all in-flight queries and mutations to prevent post-logout API calls
      queryClient.cancelQueries();
      queryClient.cancelMutations();
      
      // Clear user data and reset relevant queries
      queryClient.setQueryData(["/api/user"], null);
      queryClient.clear(); // Clear all cached data
      
      toast({
        title: "Logged out",
        description: "You have been successfully logged out.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Logout failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Function to handle when organization selection is complete
  const setOrganizationSelected = () => {
    setNeedsOrganizationSelection(false);
    toast({
      title: "Organization selected",
      description: "Welcome to your dashboard!",
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user: user ?? null,
        isLoading,
        error,
        loginMutation,
        logoutMutation,
        registerMutation,
        needsOrganizationSelection,
        setOrganizationSelected,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
