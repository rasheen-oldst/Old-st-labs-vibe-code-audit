import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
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
  const queryClient = useQueryClient();
  const [isTyping, setIsTyping] = useState(false);
  const [currentQuery, setCurrentQuery] = useState("");

  // Fetch chat history
  const { 
    data: chatHistory = [], 
    isLoading: isLoadingHistory,
    error: historyError,
    refetch: refetchHistory
  } = useQuery<ChatMessage[]>({
    queryKey: ["/api/ai-chat/history"],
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
      const res = await apiRequest("POST", "/api/ai-chat", { query });
      return await res.json();
    },
    onSuccess: () => {
      setIsTyping(false);
      setCurrentQuery("");
      queryClient.invalidateQueries({ queryKey: ["/api/ai-chat/history"] });
    },
    onError: (error: Error) => {
      setIsTyping(false);
      setCurrentQuery("");
      toast({
        title: "Error sending message",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Delete message mutation
  const { 
    mutate: deleteMessage 
  } = useMutation({
    mutationFn: async (messageId: number) => {
      const res = await apiRequest("DELETE", `/api/ai-chat/${messageId}`);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ai-chat/history"] });
      toast({
        title: "Message deleted",
        description: "The message has been removed from your history.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error deleting message",
        description: error.message,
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
    isTyping,
    currentQuery,
    refetchHistory
  };
}