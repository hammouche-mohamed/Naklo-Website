"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import BottomNav from "@/components/shared/BottomNav";

const steps = [
  { id: "placed", label: "Order Placed", time: "18:45", icon: "receipt_long" },
  { id: "preparing", label: "Kitchen Preparing", time: "18:47", icon: "skillet" },
  { id: "ready", label: "Ready to Serve", time: "Pending", icon: "room_service" },
  { id: "paid", label: "Paid & Complete", time: "Pending", icon: "check_circle" },
];

export default function OrderStatusPage() {
  const [activeStep, setActiveStep] = useState(1); // 0-indexed, 1 = preparing

  // Mock progress simulation
  useEffect(() => {
    const timer = setTimeout(() => setActiveStep(2), 5000); // move to ready after 5s
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="bg-background text-on-background font-body-md min-h-screen pt-16 pb-24 px-lg flex flex-col items-center max-w-[600px] mx-auto">
      {/* Header */}
      <header className="w-full flex items-center justify-between py-md mb-xl">
        <Link href="/menu" className="w-10 h-10 rounded-full flex items-center justify-center transition-colors hover:bg-surface-container-high -ml-sm">
          <span className="material-symbols-outlined" style={{ fontSize: "24px" }}>close</span>
        </Link>
        <span className="font-label-md font-bold text-center flex-1">Order #8842</span>
        <div className="w-10" /> {/* spacer */}
      </header>

      {/* Hero */}
      <div className="text-center mb-xl w-full">
        <div className="relative inline-flex items-center justify-center mb-md">
          {/* Pulsing ring */}
          <div className="absolute inset-0 rounded-full animate-ping opacity-20"
               style={{ backgroundColor: "var(--color-primary)", animationDuration: "2s" }} />
          
          <div className="relative w-24 h-24 rounded-full flex items-center justify-center shadow-lg"
               style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
            <span className="material-symbols-outlined text-white" style={{ fontSize: "40px", fontVariationSettings: "'FILL' 1" }}>
              {steps[activeStep].icon}
            </span>
          </div>
        </div>
        
        <h1 className="font-display-md text-2xl font-bold mt-sm" style={{ color: "var(--color-primary)" }}>
          {steps[activeStep].label}
        </h1>
        <p className="text-body-md mt-xs" style={{ color: "var(--color-on-surface-variant)" }}>
          {activeStep === 1 ? "The chef is preparing your meal with care." : "Your order is ready to be served!"}
        </p>
      </div>

      {/* Timeline */}
      <div className="w-full bg-surface-container-lowest rounded-3xl p-xl shadow-sm border border-outline-variant">
        <div className="relative">
          {/* Vertical track line */}
          <div className="absolute left-[15px] top-4 bottom-4 w-1 bg-surface-container-high rounded-full" />
          
          {/* Active track line */}
          <div className="absolute left-[15px] top-4 w-1 rounded-full transition-all duration-1000"
               style={{ 
                 height: `${(activeStep / (steps.length - 1)) * 100}%`,
                 background: "linear-gradient(to bottom, var(--color-primary), var(--color-secondary))" 
               }} />

          {/* Steps */}
          <div className="space-y-xl relative">
            {steps.map((step, idx) => {
              const isCompleted = idx <= activeStep;
              const isActive = idx === activeStep;
              
              return (
                <div key={step.id} className="flex items-center gap-md relative">
                  {/* Step Node */}
                  <div className="w-8 h-8 rounded-full flex items-center justify-center z-10 transition-colors duration-500"
                       style={{ 
                         backgroundColor: isCompleted ? (isActive ? "var(--color-primary)" : "var(--color-primary-container)") : "var(--color-surface-container-high)",
                         boxShadow: isActive ? "0 0 0 4px rgba(158,61,0,0.15)" : "none"
                       }}>
                    <span className="material-symbols-outlined" 
                          style={{ 
                            fontSize: "16px", 
                            color: isCompleted ? (isActive ? "white" : "var(--color-on-primary-container)") : "var(--color-on-surface-variant)",
                            fontVariationSettings: "'FILL' 1" 
                          }}>
                      {isCompleted ? "check" : "radio_button_unchecked"}
                    </span>
                  </div>
                  
                  {/* Step Text */}
                  <div className="flex-1">
                    <p className="font-bold text-base transition-colors" 
                       style={{ color: isCompleted ? "var(--color-on-background)" : "var(--color-on-surface-variant)" }}>
                      {step.label}
                    </p>
                    <p className="text-xs mt-1" style={{ color: "var(--color-on-surface-variant)", opacity: isCompleted ? 0.8 : 0.5 }}>
                      {step.time}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <BottomNav cartCount={0} />
    </div>
  );
}
