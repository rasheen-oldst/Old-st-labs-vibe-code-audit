import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useOrganizations } from "@/hooks/use-organizations";
import { apiRequest } from "@/lib/queryClient";

export interface ChatMessage {
  id: number;
  userId: number;
  companyId: number;
  query: string;
  response: string;
  createdAt: string;
  isDeleted: boolean;
}

export function useAiChat() {
  const { toast } = useToast();
  const { currentOrgId } = useOrganizations();
  const queryClient = useQueryClient();
  const [isTyping, setIsTyping] = useState(false);
  const [currentQuery, setCurrentQuery] = useState("");

  // Fetch chat history for current organization
  const { 
    data: chatHistory = [], 
    isLoading: isLoadingHistory,
    error: historyError,
    refetch: refetchHistory
  } = useQuery<ChatMessage[]>({
    queryKey: ["/api/ai-chat/history", currentOrgId],
    enabled: !!currentOrgId,
    staleTime: 1000 * 60 * 5, // 5 minutes
    retry: 1,
    retryDelay: 1000
  });

  // Send message mutation
  const { 
    mutate: sendMessage,
    isPending: isSending
  } = useMutation({
    mutationFn: async (query: string) => {
      setIsTyping(true);
      setCurrentQuery(query);
      try {
        const res = await apiRequest("POST", "/api/ai-chat", { query });
        
        if (!res.ok) {
          // Try to parse error JSON, but handle cases where response isn't JSON
          try {
            const errorData = await res.json();
            throw new Error(errorData.message || errorData.error || "Failed to send message");
          } catch (jsonError) {
            // If we can't parse JSON, try getting response as text
            const errorText = await res.text();
            
            // Check if it's an HTML error page (starts with <!DOCTYPE or <html)
            if (errorText.includes("<!DOCTYPE") || errorText.includes("<html")) {
              throw new Error("The AI service is temporarily unavailable");
            } else {
              throw new Error(`Server error: ${errorText.slice(0, 100)}`);
            }
          }
        }
        
        // Try to parse success response as JSON
        try {
          // First, get the response as text
          const rawText = await res.text();
          
          // Try to parse it as JSON
          try {
            // Check if the text is valid JSON
            const jsonData = JSON.parse(rawText);
            return jsonData;
          } catch (parseError) {
            console.error("JSON parse error:", parseError);
            
            // If parsing failed but we got a valid text response
            if (rawText && rawText.length > 0) {
              // Return a formatted response object
              return { 
                response: "I received your message, but there was an issue with the server response format."
              };
            }
            
            throw new Error("Could not parse server response");
          }
        } catch (textError) {
          console.error("Response reading error:", textError);
          throw new Error("Failed to read server response");
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to send message";
        console.error("Send message error:", err);
        throw new Error(`${message}`);
      }
    },
    onSuccess: () => {
      setIsTyping(false);
      setCurrentQuery("");
      queryClient.invalidateQueries({ queryKey: ["/api/ai-chat/history", currentOrgId] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai-usage", currentOrgId] });
    },
    onError: (error: Error) => {
      console.error("Chat error:", error);
      setIsTyping(false);
      setCurrentQuery("");
      
      // Check if it's a usage limit error
      if (error.message.includes("free AI interactions") || error.message.includes("upgrade to Boost")) {
        toast({
          title: "Usage Limit Reached",
          description: "You've used all 10 free AI interactions. Please upgrade to Boost for unlimited access.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error sending message",
          description: error.message || "Failed to send message. Please try again.",
          variant: "destructive",
        });
      }
    },
  });

  // Delete message mutation
  const { 
    mutate: deleteMessage,
    isPending: isDeleting
  } = useMutation({
    mutationFn: async (messageId: number) => {
      try {
        const res = await apiRequest("DELETE", `/api/ai-chat/${messageId}`);
        
        if (!res.ok) {
          // Try to parse error JSON, but handle cases where response isn't JSON
          try {
            const errorData = await res.json();
            throw new Error(errorData.message || errorData.error || "Failed to delete message");
          } catch (jsonError) {
            // If we can't parse JSON, try getting response as text
            const errorText = await res.text();
            
            // Check if it's an HTML error page
            if (errorText.includes("<!DOCTYPE") || errorText.includes("<html")) {
              throw new Error("Server error occurred while deleting the message");
            } else {
              throw new Error(`Server error: ${errorText.slice(0, 100)}`);
            }
          }
        }
        
        // Try to parse success response as JSON
        try {
          // First, get the response as text
          const rawText = await res.text();
          
          // Try to parse it as JSON
          try {
            // Check if the text is valid JSON
            const jsonData = JSON.parse(rawText);
            return jsonData;
          } catch (parseError) {
            console.error("JSON parse error:", parseError);
            
            // If parsing failed but status was OK, return a success response
            if (res.ok) {
              return { success: true };
            }
            
            throw new Error("Could not parse server response");
          }
        } catch (textError) {
          console.error("Response reading error:", textError);
          
          // Still return success if the HTTP status was OK
          if (res.ok) {
            return { success: true };
          }
          
          throw new Error("Failed to read server response");
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to delete message";
        console.error("Delete message error:", err);
        throw new Error(`${message}`);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ai-chat/history", currentOrgId] });
      toast({
        title: "Message deleted",
        description: "The message has been removed from your history.",
      });
    },
    onError: (error: Error) => {
      console.error("Delete error:", error);
      toast({
        title: "Error deleting message",
        description: error.message || "Failed to delete message. Please try again.",
        variant: "destructive",
      });
    },
  });

  return {
    chatHistory,
    isLoadingHistory,
    historyError,
    sendMessage,
    deleteMessage,
    isSending,
    isDeleting,
    isTyping,
    currentQuery,
    refetchHistory
  };
}