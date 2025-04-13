import { useState, useRef, useEffect } from "react";
import { Send, Trash2, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { useAiChat, ChatMessage } from "@/hooks/use-ai-chat";
import { formatAIResponse } from "@/lib/format-ai-response";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function AskSusanPage() {
  const [query, setQuery] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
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
  } = useAiChat();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatHistory, isTyping]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim() && !isSending) {
      sendMessage(query);
      setQuery("");
    }
  };

  const formatTimestamp = (timestamp: string) => {
    return format(new Date(timestamp), "MMM d, yyyy h:mm a");
  };

  return (
    <div className="container py-4 max-w-4xl mx-auto flex flex-col h-[calc(100vh-64px)] sticky top-[64px]">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
          <span className="text-primary font-bold text-xl">S</span>
        </div>
        <div>
          <h1 className="text-2xl font-bold">Ask Susan</h1>
          <p className="text-muted-foreground">
            Your AI Operations Director Assistant
          </p>
        </div>
      </div>

      {historyError && (
        <Alert className="mb-4 border-amber-500 bg-amber-50 dark:bg-amber-950/20">
          <AlertCircle className="h-4 w-4 text-amber-500" />
          <AlertTitle>Notice</AlertTitle>
          <AlertDescription>
            You're starting a new conversation with Susan. Your previous messages will appear here in future sessions.
          </AlertDescription>
        </Alert>
      )}

      <Card className="flex-1 overflow-hidden flex flex-col min-h-0">
        <CardContent className="p-4 flex-1 overflow-y-auto flex flex-col gap-4">
          {isLoadingHistory ? (
            <div className="flex items-center justify-center h-full">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              {(chatHistory as ChatMessage[]).length === 0 && !isTyping ? (
                <div className="flex flex-col items-center justify-center h-full gap-2 text-center p-4">
                  <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-2">
                    <span className="text-primary font-bold text-2xl">S</span>
                  </div>
                  <h3 className="text-xl font-semibold">
                    Hi, I am Susan, your Operations Director
                  </h3>
                  <p className="text-muted-foreground max-w-md">
                    I can help you with business operations advice, compliance
                    questions, and more. How may I help you today?
                  </p>
                </div>
              ) : (
                <>
                  {(chatHistory as ChatMessage[]).map((message: ChatMessage) => (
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
                          <div className="font-medium text-primary">Susan</div>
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
                          <div className="font-medium text-primary">Susan</div>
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
        <form onSubmit={handleSubmit} className="p-4">
          <div className="flex gap-2">
            <Input
              placeholder="Ask Susan a question..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={isSending}
              className="flex-1"
            />
            <Button 
              type="submit" 
              disabled={isSending || !query.trim()}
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
  );
}