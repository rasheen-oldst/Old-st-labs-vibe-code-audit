import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Check, Star, Zap, Shield, Users, Clock, MessageSquare } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import React, { useEffect, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useStripe, Elements, PaymentElement, useElements } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';

// Make sure to call `loadStripe` outside of a component's render to avoid
// recreating the `Stripe` object on every render.
if (!import.meta.env.VITE_STRIPE_PUBLIC_KEY) {
  throw new Error('Missing required Stripe key: VITE_STRIPE_PUBLIC_KEY');
}
const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLIC_KEY);

// Embedded subscription form component
function EmbeddedSubscriptionForm({ 
  plan, 
  onSuccess 
}: { 
  plan: 'monthly' | 'annual';
  onSuccess: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    if (!stripe || !elements) {
      setIsLoading(false);
      return;
    }

    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: window.location.origin + '/settings?success=true',
      },
    });

    if (error) {
      toast({
        title: "Payment Failed",
        description: error.message,
        variant: "destructive",
      });
    } else {
      toast({
        title: "Payment Successful",
        description: "Welcome to Boost! Unlimited AI interactions unlocked.",
      });
      onSuccess();
    }
    setIsLoading(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="p-4 border rounded-lg bg-gray-50">
        <PaymentElement />
      </div>
      <Button 
        type="submit" 
        disabled={!stripe || isLoading} 
        className="w-full py-3 text-lg font-semibold"
      >
        {isLoading ? 'Processing...' : `Subscribe ${plan === 'monthly' ? '£20/month' : '£200/year'}`}
      </Button>
    </form>
  );
}

export default function Upgrade() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isAnnual, setIsAnnual] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'annual' | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [isCreatingSubscription, setIsCreatingSubscription] = useState(false);

  // Fetch current AI usage
  const { data: aiUsage, isLoading: usageLoading } = useQuery({
    queryKey: ["/api/ai-usage"],
  });

  // Fetch current subscription status
  const { data: subscriptionDetails } = useQuery({
    queryKey: ["/api/stripe/subscription-details"],
    retry: false,
  });

  const handleSubscribe = async (plan: 'monthly' | 'annual') => {
    setIsCreatingSubscription(true);
    setSelectedPlan(plan);
    
    try {
      const response = await fetch('/api/stripe/create-subscription-intent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ plan }),
      });

      if (!response.ok) {
        throw new Error('Failed to create subscription');
      }

      const data = await response.json();
      setClientSecret(data.clientSecret);
    } catch (error) {
      console.error('Error creating subscription:', error);
      toast({
        title: "Error",
        description: "Failed to start subscription. Please try again.",
        variant: "destructive",
      });
      setSelectedPlan(null);
    } finally {
      setIsCreatingSubscription(false);
    }
  };

  const features = [
    {
      icon: <MessageSquare className="w-5 h-5" />,
      title: "Unlimited AI Interactions",
      description: "Chat with Susan, your AI operations director, without limits"
    },
    {
      icon: <Zap className="w-5 h-5" />,
      title: "Advanced Contract Analysis",
      description: "AI-powered contract review and risk assessment"
    },
    {
      icon: <Shield className="w-5 h-5" />,
      title: "Priority Support", 
      description: "Get help when you need it with priority assistance"
    },
    {
      icon: <Users className="w-5 h-5" />,
      title: "Team Collaboration",
      description: "Enhanced features for team workflow management"
    },
    {
      icon: <Clock className="w-5 h-5" />,
      title: "Advanced Reporting",
      description: "Detailed analytics and compliance reporting"
    }
  ];

  // Show payment form if a plan is selected
  if (selectedPlan && clientSecret) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-12">
        <div className="max-w-2xl mx-auto px-4">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-4">Complete Your Subscription</h1>
            <p className="text-gray-600">
              You're subscribing to Boost Plan - {selectedPlan === 'monthly' ? '£20/month' : '£200/year'}
            </p>
          </div>
          
          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Star className="w-5 h-5 text-yellow-500" />
                Boost Plan - {selectedPlan === 'monthly' ? 'Monthly' : 'Annual'}
              </CardTitle>
              <CardDescription>
                Unlock unlimited AI-powered operations for your business
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Elements stripe={stripePromise} options={{ clientSecret }}>
                <EmbeddedSubscriptionForm 
                  plan={selectedPlan}
                  onSuccess={() => {
                    // Redirect to settings after successful payment
                    window.location.href = '/settings?success=true';
                  }}
                />
              </Elements>
            </CardContent>
          </Card>

          <div className="text-center mt-6">
            <Button 
              variant="ghost" 
              onClick={() => {
                setSelectedPlan(null);
                setClientSecret(null);
              }}
            >
              ← Back to Plans
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-16">
          <Badge variant="secondary" className="mb-4">
            <Star className="w-4 h-4 mr-1" />
            Boost Your Operations
          </Badge>
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-6">
            Choose Your <span className="text-blue-600">Boost</span> Plan
          </h1>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            Unlock unlimited AI-powered operations management for your business. 
            Get unlimited interactions with Susan, advanced contract analysis, and priority support.
          </p>
        </div>

        {/* Current Usage */}
        {!usageLoading && aiUsage && typeof aiUsage === 'object' && 'currentMonth' in aiUsage && (
          <div className="max-w-2xl mx-auto mb-12">
            <Card className="bg-blue-50 border-blue-200">
              <CardContent className="p-6 text-center">
                <h3 className="text-lg font-semibold text-blue-900 mb-2">Current Plan: Free</h3>
                <p className="text-blue-700">
                  You've used <span className="font-bold">{(aiUsage as any).currentMonth?.count || 0} of 10</span> free AI interactions this lifetime
                </p>
                {((aiUsage as any).currentMonth?.count || 0) >= 10 && (
                  <p className="text-red-600 font-medium mt-2">
                    You've reached your free interaction limit. Upgrade to continue using AI features.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Billing Toggle */}
        <div className="flex items-center justify-center mb-12">
          <div className="flex items-center gap-4 p-1 bg-white rounded-lg border shadow-sm">
            <span className={`px-4 py-2 text-sm font-medium ${!isAnnual ? 'text-blue-600' : 'text-gray-500'}`}>
              Monthly
            </span>
            <Switch
              checked={isAnnual}
              onCheckedChange={setIsAnnual}
              className="data-[state=checked]:bg-blue-600"
            />
            <span className={`px-4 py-2 text-sm font-medium ${isAnnual ? 'text-blue-600' : 'text-gray-500'}`}>
              Annual
            </span>
            {isAnnual && (
              <Badge variant="secondary" className="ml-2 bg-green-100 text-green-800">
                Save £40
              </Badge>
            )}
          </div>
        </div>

        {/* Pricing Cards */}
        <div className="grid lg:grid-cols-2 gap-8 max-w-5xl mx-auto mb-16">
          {/* Free Plan */}
          <Card className="relative border-gray-200">
            <CardHeader className="text-center pb-8">
              <CardTitle className="text-2xl">Free Plan</CardTitle>
              <CardDescription className="text-base">Perfect for trying out Buybill</CardDescription>
              <div className="mt-4">
                <span className="text-4xl font-bold">£0</span>
                <span className="text-gray-500 ml-2">forever</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <Check className="w-5 h-5 text-green-500" />
                  <span>10 lifetime AI interactions</span>
                </div>
                <div className="flex items-center gap-3">
                  <Check className="w-5 h-5 text-green-500" />
                  <span>Basic compliance tracking</span>
                </div>
                <div className="flex items-center gap-3">
                  <Check className="w-5 h-5 text-green-500" />
                  <span>Document management</span>
                </div>
                <div className="flex items-center gap-3">
                  <Check className="w-5 h-5 text-green-500" />
                  <span>Supplier relationship tools</span>
                </div>
              </div>
              <Button variant="outline" className="w-full mt-6" disabled>
                Current Plan
              </Button>
            </CardContent>
          </Card>

          {/* Boost Plan */}
          <Card className="relative border-blue-200 shadow-lg scale-105">
            <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
              <Badge className="bg-blue-600 text-white px-4 py-1">
                Most Popular
              </Badge>
            </div>
            <CardHeader className="text-center pb-8 pt-8">
              <CardTitle className="text-2xl text-blue-600">Boost Plan</CardTitle>
              <CardDescription className="text-base">Unlimited AI-powered operations</CardDescription>
              <div className="mt-4">
                <span className="text-4xl font-bold">
                  £{isAnnual ? '200' : '20'}
                </span>
                <span className="text-gray-500 ml-2">
                  per {isAnnual ? 'year' : 'month'}
                </span>
                {isAnnual && (
                  <div className="text-sm text-green-600 font-medium mt-1">
                    Save £40/year
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <Check className="w-5 h-5 text-blue-500" />
                  <span className="font-medium">Unlimited AI interactions</span>
                </div>
                <div className="flex items-center gap-3">
                  <Check className="w-5 h-5 text-blue-500" />
                  <span>Advanced contract analysis</span>
                </div>
                <div className="flex items-center gap-3">
                  <Check className="w-5 h-5 text-blue-500" />
                  <span>Priority customer support</span>
                </div>
                <div className="flex items-center gap-3">
                  <Check className="w-5 h-5 text-blue-500" />
                  <span>Advanced AI features</span>
                </div>
                <div className="flex items-center gap-3">
                  <Check className="w-5 h-5 text-blue-500" />
                  <span>Team collaboration tools</span>
                </div>
                <div className="flex items-center gap-3">
                  <Check className="w-5 h-5 text-blue-500" />
                  <span>Advanced reporting & analytics</span>
                </div>
              </div>
              <Button 
                className="w-full mt-6 bg-blue-600 hover:bg-blue-700 text-white py-3 text-lg font-semibold"
                onClick={() => handleSubscribe(isAnnual ? 'annual' : 'monthly')}
                disabled={isCreatingSubscription}
              >
                {isCreatingSubscription ? 'Starting...' : `Subscribe ${isAnnual ? '£200/year' : '£20/month'}`}
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Features Section */}
        <div className="max-w-4xl mx-auto mb-16">
          <h2 className="text-3xl font-bold text-center text-gray-900 mb-12">
            What You Get with Boost
          </h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <div key={index} className="text-center">
                <div className="inline-flex items-center justify-center w-12 h-12 bg-blue-100 rounded-lg mb-4">
                  <div className="text-blue-600">
                    {feature.icon}
                  </div>
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  {feature.title}
                </h3>
                <p className="text-gray-600">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Security & Trust */}
        <div className="text-center py-12 border-t">
          <div className="flex items-center justify-center gap-8 text-sm text-gray-500">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4" />
              <span>Secure payments powered by Stripe</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4" />
              <span>Cancel anytime</span>
            </div>
          </div>
          <p className="mt-4 text-gray-600">
            Questions? Contact us at{" "}
            <a href="mailto:support@buybill.co" className="text-blue-600 hover:underline">
              support@buybill.co
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}