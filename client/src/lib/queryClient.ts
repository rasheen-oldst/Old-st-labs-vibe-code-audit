import { QueryClient, QueryFunction } from "@tanstack/react-query";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
  isFormData: boolean = false
): Promise<Response> {
  const headers: Record<string, string> = {};
  let body: any = undefined;
  
  console.log(`API Request: ${method} ${url}`, data);
  
  if (data) {
    if (isFormData) {
      // Don't set Content-Type for FormData, browser will set it with boundary
      body = data as FormData;
      // Log FormData entries for debugging
      if (body instanceof FormData) {
        console.log("FormData contents:");
        for (const entry of Array.from(body.entries())) {
          console.log(`  ${entry[0]}: ${entry[1]}`);
        }
      }
    } else {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(data);
    }
  }
  
  const res = await fetch(url, {
    method,
    headers,
    body,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const res = await fetch(queryKey[0] as string, {
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false, // Disable window focus refetching to prevent modal unmounting
      staleTime: 5 * 60 * 1000, // 5 minutes - prevent aggressive refetching that unmounts modals
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
