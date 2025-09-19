import React, { useState, useRef, useEffect, useMemo } from "react";
import { Send, Trash2, Loader2, Plus, ArrowLeft, Menu, X, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { useAiChat, ChatMessage } from "@/hooks/use-ai-chat";
import { formatAIResponse } from "@/lib/format-ai-response";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useOrganizations } from "@/hooks/use-organizations";
import { apiRequest } from "@/lib/queryClient";
import { User } from "@shared/schema";

// Group type for conversations
interface ConversationGroup {
  date: string;
  messages: ChatMessage[];
}

export default function AskSusanPage() {
  const [query, setQuery] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeConversation, setActiveConversation] = useState<string | null>(null);
  const [showNewChat, setShowNewChat] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const { currentOrgId } = useOrganizations();
  
  // Get the current user to personalize the greeting
  const { data: currentUser } = useQuery<any>({
    queryKey: ['/api/user', currentOrgId],
    enabled: !!currentOrgId,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  // Get AI usage data to check limits for current organization
  const { data: aiUsage } = useQuery<{
    totalUsage: number;
    freeLimit: number;
    hasSubscription: boolean;
    remaining: number | string;
    isLimitReached: boolean;
  }>({
    queryKey: ['/api/ai-usage', currentOrgId],
    enabled: !!currentOrgId,
    staleTime: 1000 * 60, // 1 minute
  });

  const {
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
  } = useAiChat();

  // Group chat messages by date (for conversation history)
  const conversationGroups = useMemo(() => {
    if (!chatHistory || chatHistory.length === 0) return [];
    
    // Sort messages by date (newest first)
    const sortedMessages = [...chatHistory].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    
    // Group by date (year-month-day)
    const groups: Record<string, ChatMessage[]> = {};
    
    sortedMessages.forEach(message => {
      const date = new Date(message.createdAt);
      const dateKey = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
      
      if (!groups[dateKey]) {
        groups[dateKey] = [];
      }
      
      groups[dateKey].push(message);
    });
    
    // Convert to array and sort by date (newest first)
    return Object.entries(groups)
      .map(([date, messages]) => ({ date, messages }))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [chatHistory]);

  // Filter chat history based on active conversation
  const filteredChatHistory = useMemo(() => {
    if (!activeConversation || !chatHistory) return [];
    
    // Parse active conversation date
    const [year, month, day] = activeConversation.split('-').map(Number);
    const startDate = new Date(year, month - 1, day);
    const endDate = new Date(year, month - 1, day + 1); // Next day
    
    // Filter messages between start and end date
    return chatHistory.filter(message => {
      const messageDate = new Date(message.createdAt);
      return messageDate >= startDate && messageDate < endDate;
    }).sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }, [activeConversation, chatHistory]);

  // Handle the deletion of an entire conversation
  const handleDeleteConversation = async (dateKey: string) => {
    try {
      if (!window.confirm('Are you sure you want to delete this entire conversation?')) {
        return;
      }
      
      // Parse the date key
      const [year, month, day] = dateKey.split('-').map(Number);
      const startDate = new Date(year, month - 1, day);
      const endDate = new Date(year, month - 1, day + 1); // Next day
      
      // Find all message IDs for this date
      const messageIds = chatHistory
        .filter(message => {
          const messageDate = new Date(message.createdAt);
          return messageDate >= startDate && messageDate < endDate;
        })
        .map(message => message.id);
      
      // Delete each message
      for (const id of messageIds) {
        await deleteMessage(id);
      }
      
      toast({
        title: "Conversation deleted",
        description: "The entire conversation has been removed from your history."
      });
      
      // Clear active conversation if it was deleted
      if (activeConversation === dateKey) {
        setActiveConversation(null);
        setShowNewChat(true);
      }
      
      // Refresh history
      refetchHistory();
    } catch (error) {
      console.error("Error deleting conversation:", error);
      toast({
        title: "Error deleting conversation",
        description: "Failed to delete the conversation. Please try again.",
        variant: "destructive"
      });
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [filteredChatHistory, isTyping]);

  // Check for inappropriate content in the message
  const checkInappropriateContent = (text: string): boolean => {
    const inappropriatePatterns = [
      /\b(fuck|shit|damn|bitch|cunt|asshole|dick|porn|sex)\b/i,
      /\b(kill|murder|suicide|terrorist|bomb)\b/i,
      /(inappropriate|explicit|offensive|sexual) content/i
    ];
    
    return inappropriatePatterns.some(pattern => pattern.test(text));
  };
  
  // Handle witty responses for inappropriate messages
  const handleInappropriateMessage = (): string => {
    const wittyResponses = [
      "Now, dear, that's hardly appropriate conversation! Let's stick to proper business matters, shall we?",
      "I'm Susan, Ops Director, not your drinking buddy! Let's maintain standards and focus on business topics where I can be most helpful.",
      "That's not the sort of thing we discuss in polite company. I'm here to help with your business operations, not... whatever that was.",
      "My word! In all my years as an Ops Director, I've never! Let's redirect to proper business matters where I can provide real value.",
      "It's not proper to discuss such things with a lady! Now, shall we focus on how I can help your business grow instead?",
      "We simply don't entertain that sort of talk here. Back to business matters at once, if you please!",
      "Good heavens! What would the headmaster say? Let's return to professional matters immediately.",
      "I'm clutching my pearls in shock! In my day, we discussed inventory management, not... this.",
      "Oh my! I'm afraid my boarding school education hasn't prepared me for such questions. Let's discuss your supply chain instead.",
      "I must say, that's quite enough of that! Let's focus on helping your business thrive, shall we?"
    ];
    
    // Return a random witty response
    return wittyResponses[Math.floor(Math.random() * wittyResponses.length)];
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim() && !isSending) {
      // If no active conversation, we're starting a new one
      if (!activeConversation) {
        const today = new Date();
        const dateKey = `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`;
        setActiveConversation(dateKey);
        setShowNewChat(false);
      }
      
      // Check if the message contains inappropriate content
      if (checkInappropriateContent(query)) {
        // Create a synthetic response with a witty message
        const wittyResponse = handleInappropriateMessage();
        
        // Display a toast to inform the user
        toast({
          title: "Mind your manners!",
          description: "Susan expects proper decorum. Let's focus on business topics.",
          variant: "default"
        });
        
        // Store both the query and response
        sendMessage(query);
      } else {
        // Normal message processing
        sendMessage(query);
      }
      
      setQuery("");
    }
  };

  const startNewChat = () => {
    setActiveConversation(null);
    setShowNewChat(true);
  };

  const formatTimestamp = (timestamp: string) => {
    return format(new Date(timestamp), "MMM d, yyyy h:mm a");
  };
  
  const formatConversationDate = (dateKey: string) => {
    const [year, month, day] = dateKey.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return format(date, "MMMM d, yyyy");
  };
  
  // Get the user's first name for the personalized greeting
  const userFirstName = currentUser?.firstName || "there";

  return (
    <div className="container py-4 max-w-5xl mx-auto flex h-[calc(100vh-64px)] sticky top-[64px] gap-4">
      {/* Conversation History Sidebar */}
      <div className={`${sidebarOpen ? 'w-64' : 'w-0'} flex-shrink-0 transition-all duration-300 overflow-hidden border-r`}>
        <div className="h-full flex flex-col">
          {/* New Chat Button */}
          <Button 
            variant="ghost" 
            className="mb-3 flex items-center justify-start py-2 px-3 rounded-lg w-full"
            onClick={startNewChat}
          >
            <Plus className="h-4 w-4 mr-2" />
            New Chat
          </Button>
          
          <Separator className="mb-3" />
          
          {/* Conversation List */}
          <div className="flex-1 overflow-y-auto">
            {conversationGroups.map((group) => {
              // Get the first message query as conversation title (truncated)
              const firstMessage = group.messages[0];
              let title = firstMessage.query.slice(0, 30);
              if (firstMessage.query.length > 30) title += '...';
              
              return (
                <div key={group.date} className="mb-2">
                  <div className="flex justify-between items-center py-1 px-2 rounded hover:bg-secondary/30">
                    <Button 
                      variant="ghost" 
                      className="text-xs justify-start py-1 h-auto w-full"
                      onClick={() => {
                        setActiveConversation(group.date);
                        setShowNewChat(false);
                      }}
                    >
                      <span className="truncate">{title}</span>
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-6 w-6 opacity-50 hover:opacity-100"
                      onClick={() => handleDeleteConversation(group.date)}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                  <div className="px-2 text-xs text-muted-foreground">
                    {formatConversationDate(group.date)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      
      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <span className="text-primary font-bold text-xl">S</span>
            </div>
            <div>
              <h1 className="text-2xl font-bold">Hello {userFirstName}, what can I do for you?</h1>
              <p className="text-muted-foreground">
                I'm Susan, your Ops Director, let's get your organisation growing
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="hidden md:flex"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>

        {historyError && !activeConversation && showNewChat && (
          <Alert className="mb-4 border-amber-500 bg-amber-50 dark:bg-amber-950/20">
            <AlertCircle className="h-4 w-4 text-amber-500" />
            <AlertTitle>Notice</AlertTitle>
            <AlertDescription>
              You're starting a new conversation with Susan, your Ops Director. Your previous messages will appear in the sidebar.
            </AlertDescription>
          </Alert>
        )}

        {/* Active Conversation Heading */}
        {activeConversation && (
          <div className="flex items-center mb-3 gap-2">
            <Button 
              variant="ghost" 
              size="sm"
              onClick={startNewChat}
              className="h-8"
            >
              <ArrowLeft className="h-4 w-4 mr-1" />
              Back
            </Button>
            <h2 className="text-sm font-medium">
              Conversation from {formatConversationDate(activeConversation)}
            </h2>
          </div>
        )}

        <Card className="flex-1 overflow-hidden flex flex-col min-h-0">
          <CardContent className="p-4 flex-1 overflow-y-auto flex flex-col gap-4">
            {isLoadingHistory ? (
              <div className="flex items-center justify-center h-full">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                {showNewChat && (!activeConversation || filteredChatHistory.length === 0) && !isTyping ? (
                  <div className="flex flex-col items-center justify-center h-full gap-2 text-center p-4">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-2">
                      <span className="text-primary font-bold text-2xl">S</span>
                    </div>
                    <h3 className="text-xl font-semibold">
                      Hi {userFirstName}, I'm Susan, your Ops Director
                    </h3>
                    <p className="text-muted-foreground max-w-md">
                      I can help you with business operations advice, compliance
                      questions, and more. How may I help you today?
                    </p>
                  </div>
                ) : (
                  <>
                    {(!activeConversation ? [] : filteredChatHistory).map((message: ChatMessage) => (
                      <div key={message.id} className="space-y-2">
                        <div className="flex items-start gap-2">
                          <div className="flex-1 bg-secondary/50 p-3 rounded-lg">
                            <div className="flex justify-between items-start">
                              <div className="font-medium">You</div>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                onClick={() => deleteMessage(message.id)}
                                disabled={isDeleting}
                              >
                                {isDeleting ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Trash2 className="h-4 w-4" />
                                )}
                                <span className="sr-only">Delete message</span>
                              </Button>
                            </div>
                            <p className="mt-1">{message.query}</p>
                            <div className="text-xs text-muted-foreground mt-1">
                              {formatTimestamp(message.createdAt)}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-start gap-2">
                          <div className="flex-1 bg-primary/10 p-3 rounded-lg">
                            <div className="font-medium text-primary">
                              {/* Changed back to "Susan, Ops Director" */}
                              Susan, Ops Director
                            </div>
                            <div 
                              className="mt-1 prose prose-sm max-w-none"
                              dangerouslySetInnerHTML={{ __html: formatAIResponse(message.response) }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                    {isTyping && (
                      <>
                        <div className="flex items-start gap-2">
                          <div className="flex-1 bg-secondary/50 p-3 rounded-lg">
                            <div className="font-medium">You</div>
                            <p className="mt-1">{currentQuery}</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-2">
                          <div className="flex-1 bg-primary/10 p-3 rounded-lg">
                            <div className="font-medium text-primary">
                              {/* Changed back to "Susan, Ops Director" */}
                              Susan, Ops Director
                            </div>
                            <div className="flex items-center mt-2">
                              <Loader2 className="h-4 w-4 animate-spin mr-2" />
                              <span>Thinking...</span>
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </>
                )}
                <div ref={messagesEndRef} />
              </>
            )}
          </CardContent>
          <Separator />
          
          {/* Usage Limit Notification */}
          {aiUsage?.isLimitReached && (
            <div className="p-4 pb-2">
              <Alert className="border-orange-200 bg-orange-50">
                <AlertCircle className="h-4 w-4 text-orange-600" />
                <AlertTitle className="text-orange-800">AI Usage Limit Reached</AlertTitle>
                <AlertDescription className="text-orange-700">
                  You've used all {aiUsage.freeLimit} free AI interactions. 
                  <Button 
                    variant="link" 
                    className="p-0 h-auto text-orange-600 font-medium underline ml-1"
                    onClick={() => window.location.href = '/upgrade'}
                  >
                    Upgrade to Boost
                  </Button>
                  {" "}for unlimited AI access.
                </AlertDescription>
              </Alert>
            </div>
          )}
          
          <form onSubmit={handleSubmit} className="p-4">
            <div className="flex gap-2">
              <Input
                placeholder={aiUsage?.isLimitReached ? "Upgrade to Boost to continue using AI features" : "How can I help with your business operations today?"}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                disabled={isSending || aiUsage?.isLimitReached || !currentOrgId}
                className="flex-1"
              />
              <Button 
                type="submit" 
                disabled={isSending || !query.trim() || aiUsage?.isLimitReached || !currentOrgId}
              >
                {isSending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span className="sr-only">Send</span>
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}