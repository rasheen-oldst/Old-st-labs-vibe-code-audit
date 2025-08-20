import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import React, { useEffect, useState } from "react";

// Subscription button component
function SubscriptionButton({ 
  className = "", 
  children, 
  plan = 'monthly' 
}: { 
  className?: string; 
  children: React.ReactNode;
  plan?: 'monthly' | 'annual';
}) {
  const [isLoading, setIsLoading] = useState(false);

  const handleSubscribe = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/stripe/create-checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ plan }),
      });
      
      const data = await response.json();
      
      if (response.ok) {
        window.location.href = data.url;
      } else {
        console.error('Error creating checkout session:', data.error);
        alert('Failed to create checkout session. Please try again.');
      }
    } catch (error) {
      console.error('Error:', error);
      alert('An error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button 
      onClick={handleSubscribe}
      disabled={isLoading}
      className={className}
    >
      {isLoading ? 'Creating session...' : children}
    </Button>
  );
}

// Professional subscription pricing section
function SubscriptionPricing() {
  return (
    <div className="space-y-6">
      {/* Monthly Plan */}
      <div className="bg-gradient-to-r from-blue-50 to-green-50 p-6 rounded-lg border-2 border-blue-200">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-xl font-bold text-gray-900">Monthly Plan</h3>
            <p className="text-gray-600">Perfect for growing businesses</p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-bold text-blue-600">£20</div>
            <div className="text-sm text-gray-500">per month</div>
          </div>
        </div>
        <SubscriptionButton 
          plan="monthly"
          className="w-full bg-green-600 hover:bg-green-700 text-white py-3 text-lg font-semibold"
        >
          Subscribe Monthly - £20/month
        </SubscriptionButton>
      </div>

      {/* Annual Plan */}
      <div className="bg-gradient-to-r from-purple-50 to-blue-50 p-6 rounded-lg border-2 border-purple-200 relative">
        <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
          <Badge className="bg-purple-600 text-white px-3 py-1">Most Popular</Badge>
        </div>
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-xl font-bold text-gray-900">Annual Plan</h3>
            <p className="text-gray-600">Save 17% with yearly billing</p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-bold text-purple-600">£200</div>
            <div className="text-sm text-gray-500">per year</div>
            <div className="text-xs text-green-600 font-medium">Save £40/year</div>
          </div>
        </div>
        <SubscriptionButton 
          plan="annual"
          className="w-full bg-purple-600 hover:bg-purple-700 text-white py-3 text-lg font-semibold"
        >
          Subscribe Annually - £200/year
        </SubscriptionButton>
      </div>
    </div>
  );
}

export default function UpgradePage() {
  const { user } = useAuth();
  
  const { data: aiUsage } = useQuery({
    queryKey: ["/api/ai-usage"],
    enabled: !!user,
  }) as { data: any };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-3xl font-bold text-gray-900 mb-4">
          Upgrade to Boost
        </h1>
        <p className="text-lg text-gray-600">
          Unlock unlimited AI interactions with Susan, your operations director
        </p>
      </div>

      {/* Current Plan Status */}
      <div className="bg-gray-50 border rounded-lg p-6 mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Current Plan: Free</h3>
            <p className="text-gray-600">
              You've used {(aiUsage as any)?.currentMonth?.count || 0} of 10 free AI interactions
            </p>
          </div>
          <Badge variant="outline">Limited</Badge>
        </div>
      </div>

      {/* Subscription Card */}
      <Card id="stripe-pricing-section">
        <CardHeader>
          <CardTitle>Boost Plan - £20/month</CardTitle>
          <CardDescription>
            Unlock unlimited AI-powered operations for your business
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Benefits List */}
          <div className="grid md:grid-cols-2 gap-4 p-4 bg-blue-50 rounded-lg mb-6">
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 text-green-600" />
              <span className="font-semibold">Unlimited AI interactions</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 text-green-600" />
              <span>Unlimited contract analysis</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 text-green-600" />
              <span>Priority support</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 text-green-600" />
              <span>Advanced AI features</span>
            </div>
          </div>

          {/* Subscription Pricing */}
          <SubscriptionPricing />
        </CardContent>
      </Card>

      {/* Additional Information */}
      <div className="text-center text-sm text-gray-500">
        <p>
          Secure payments powered by Stripe. Cancel anytime. Questions? Contact us at{" "}
          <a href="mailto:support@buybill.co" className="text-blue-600 hover:underline">
            support@buybill.co
          </a>
        </p>
      </div>
    </div>
  );
}