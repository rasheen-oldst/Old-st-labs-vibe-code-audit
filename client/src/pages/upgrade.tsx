import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import React, { useEffect, useState } from "react";

// Fallback subscription button
function DirectSubscriptionButton() {
  const [isLoading, setIsLoading] = useState(false);

  const handleDirectBilling = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/stripe/create-checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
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
    <div className="text-center p-6">
      <Button 
        onClick={handleDirectBilling}
        disabled={isLoading}
        className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 text-lg disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isLoading ? 'Creating session...' : 'Subscribe to Boost - £20/month'}
      </Button>
      <p className="text-sm text-gray-500 mt-3">
        Secure billing powered by Stripe
      </p>
    </div>
  );
}

// Stripe pricing table component  
function StripeEmbedded({ userEmail }: { userEmail: string }) {
  const [stripeLoaded, setStripeLoaded] = useState(false);
  const [tableCreated, setTableCreated] = useState(false);

  useEffect(() => {
    // Load Stripe pricing table script
    if (!document.querySelector('script[src="https://js.stripe.com/v3/pricing-table.js"]')) {
      const script = document.createElement('script');
      script.src = 'https://js.stripe.com/v3/pricing-table.js';
      script.async = true;
      script.onload = () => {
        console.log('Stripe pricing table script loaded');
        setStripeLoaded(true);
      };
      script.onerror = () => {
        console.error('Failed to load Stripe pricing table script');
      };
      document.head.appendChild(script);
    } else {
      setStripeLoaded(true);
    }
  }, []);

  return (
    <div className="stripe-pricing-wrapper">
      {!stripeLoaded && (
        <div className="text-center py-8">
          <p className="text-gray-600">Loading payment options...</p>
        </div>
      )}
      
      <div 
        ref={(el) => {
          if (el && !tableCreated && stripeLoaded && userEmail) {
            try {
              const stripeTable = document.createElement('stripe-pricing-table');
              stripeTable.setAttribute('pricing-table-id', 'prctbl_1RdfF5Kg2vbmnySCTutO3Dxl');
              stripeTable.setAttribute('publishable-key', 'pk_live_51RHYTVKg2vbmnySC4HlTH8BPbpmVOucrDxtkfJab9kR0lzpEvVdJXVLZog7W66IK8tO30WRinlLHx8FCmA1lAYQ500rtdrhWPD');
              stripeTable.setAttribute('customer-email', userEmail);
              el.appendChild(stripeTable);
              setTableCreated(true);
              console.log('Stripe pricing table created with email:', userEmail);
            } catch (error) {
              console.error('Error creating Stripe pricing table:', error);
            }
          }
        }}
        style={{ minHeight: stripeLoaded ? '300px' : '0px' }}
      />
      
      {/* Always show fallback button in development */}
      <div className="mt-6 pt-6 border-t">
        <p className="text-center text-gray-600 mb-4">
          Alternative payment method:
        </p>
        <DirectSubscriptionButton />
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

          {/* Stripe Pricing Table */}
          <StripeEmbedded userEmail={user?.email || ''} />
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