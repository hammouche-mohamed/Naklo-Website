"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/LanguageContext";
import { t } from "@/lib/translations";

interface Subscription {
  subscriptionTier: string;
  subscriptionStatus: string;
  subscriptionStartDate: string | null;
  subscriptionEndDate: string | null;
  subscriptionGracePeriodEnd: string | null;
  isAccessDisabled: boolean;
  lastPaymentDate: string | null;
}

const TIER_INFO = {
  BASIC: { nameKey: "tierBasic", price: "500 DZD/month", features: ["basic_feat_1", "basic_feat_2", "basic_feat_3"] },
  MID: { nameKey: "tierMid", price: "1000 DZD/month", features: ["mid_feat_1", "mid_feat_2", "mid_feat_3"] },
  ADVANCED: { nameKey: "tierAdvanced", price: "1500 DZD/month", features: ["advanced_feat_1", "advanced_feat_2", "advanced_feat_3", "advanced_feat_4"] },
};

const STATUS_INFO: Record<string, { key: string; color: string }> = {
  ACTIVE: { key: "subscriptionStatusActive", color: "text-green-600" },
  GRACE_PERIOD: { key: "subscriptionStatusGracePeriod", color: "text-orange-600" },
  EXPIRED: { key: "subscriptionStatusExpired", color: "text-red-600" },
  SUSPENDED: { key: "subscriptionStatusSuspended", color: "text-red-800" },
};

export default function SubscriptionPage() {
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTier, setSelectedTier] = useState<string | null>(null);
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [processingTier, setProcessingTier] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const { lang } = useLanguage();

  useEffect(() => {
    const fetchSubscription = async () => {
      try {
        const res = await fetch("/api/restaurants/subscription/status");
        if (res.ok) {
          const data = await res.json();
          setSubscription(data.subscription);
          setSelectedTier(data.subscription.subscriptionTier);
        }
      } catch (error) {
        console.error("Failed to fetch subscription:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchSubscription();
  }, []);

  const handleUpgrade = async (toTier: string) => {
    if (toTier === subscription?.subscriptionTier) return;

    setIsUpgrading(true);
    setProcessingTier(toTier);
    try {
      const res = await fetch("/api/restaurants/subscription/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toTier, paymentMethod: "STRIPE" }),
      });

      if (res.ok) {
        const data = await res.json();
        setSuccessMessage(`${t(lang, "upgrade_successful")}\n${t(lang, "chargeLabel")} ${data.chargeAmount} DZD${data.proratedAmount ? `\n${t(lang, "proratedLabel")} ${data.proratedAmount} DZD` : ""}`);
        setSelectedTier(toTier);
        const refreshRes = await fetch("/api/restaurants/subscription/status");
        if (refreshRes.ok) {
          const refreshData = await refreshRes.json();
          setSubscription(refreshData.subscription);
        }
      } else {
        const error = await res.json();
        setErrorMessage(error.error || t(lang, "upgrade_successful"));
      }
    } catch (error) {
      setErrorMessage("Network error");
      console.error(error);
    } finally {
      setIsUpgrading(false);
      setProcessingTier(null);
    }
  };

  const handleDowngrade = async (toTier: string) => {
    if (!confirm(t(lang, "confirmDowngrade"))) {
      return;
    }
    setProcessingTier(toTier);
    try {
      const res = await fetch("/api/restaurants/subscription/downgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toTier }),
      });

      if (res.ok) {
        setSuccessMessage(t(lang, "downgradeScheduled"));
      } else {
        const error = await res.json();
        setErrorMessage(error.error || t(lang, "downgradeScheduled"));
      }
    } catch (error) {
      setErrorMessage("Network error");
      console.error(error);
    } finally {
      setProcessingTier(null);
    }
  };

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: "36px" }}>
          progress_activity
        </span>
      </div>
    );
  }

  if (!subscription) {
    return (
      <div className="h-full flex items-center justify-center">
        <p className="text-on-surface-variant">{t(lang, "failedLoadSubscription")}</p>
      </div>
    );
  }

  const statusInfo = STATUS_INFO[subscription.subscriptionStatus] || { key: "unknown", color: "text-gray-600" };
  const tierInfo = TIER_INFO[subscription.subscriptionTier as keyof typeof TIER_INFO] || TIER_INFO.BASIC;
  const statusLabel = statusInfo.key === "unknown" ? "Unknown" : t(lang, statusInfo.key as any);
  const endDate = subscription.subscriptionEndDate ? new Date(subscription.subscriptionEndDate).toLocaleDateString() : "N/A";
  const graceEnd = subscription.subscriptionGracePeriodEnd ? new Date(subscription.subscriptionGracePeriodEnd).toLocaleDateString() : null;

  return (
    <div className="h-full flex flex-col overflow-y-auto custom-scrollbar pr-sm">
      <div className="mb-xl">
        <h1 className="text-display-sm font-bold text-on-background">{t(lang, "subscription")}</h1>
        <p className="text-body-md mt-xs text-on-surface-variant">{t(lang, "subscription_manage_desc")}</p>
      </div>

      {/* Current Status */}
      <div className="p-lg rounded-3xl bg-surface-container-lowest border border-outline-variant shadow-sm mb-lg">
        <div className="flex justify-between items-start mb-md">
          <div>
            <h2 className="font-bold text-lg text-on-background">{t(lang, tierInfo.nameKey as any)}</h2>
            <p className="text-body-sm text-on-surface-variant mt-xs">{tierInfo.price}</p>
          </div>
          <span className={`font-bold text-sm px-md py-sm rounded-lg ${statusInfo.color} bg-surface-container`}>
            {statusLabel}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-md mt-lg">
          <div>
            <p className="text-label-sm text-on-surface-variant uppercase">{t(lang, "expires")}</p>
            <p className="font-bold text-on-background mt-xs">{endDate}</p>
          </div>
          {graceEnd && (
            <div>
              <p className="text-label-sm text-on-surface-variant uppercase">{t(lang, "gracePeriodEnds")}</p>
              <p className="font-bold text-red-600 mt-xs">{graceEnd}</p>
            </div>
          )}
          <div>
            <p className="text-label-sm text-on-surface-variant uppercase">{t(lang, "lastPayment")}</p>
            <p className="font-bold text-on-background mt-xs">
              {subscription.lastPaymentDate ? new Date(subscription.lastPaymentDate).toLocaleDateString() : "N/A"}
            </p>
          </div>
        </div>

        {subscription.isAccessDisabled && (
          <div className="mt-lg p-md rounded-lg bg-red-50 border border-red-200">
            <p className="text-red-800 font-bold">{t(lang, "accountSuspendedTitle")}</p>
            <p className="text-red-700 text-sm mt-xs">{t(lang, "accountSuspendedBody")}</p>
          </div>
        )}
      </div>

      {/* Tier Selection */}
      <div className="mb-lg">
        <h3 className="font-bold text-lg mb-md">{t(lang, "choosePlan")}</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-lg">
          {["BASIC", "MID", "ADVANCED"].map((tier) => {
            const tierData = TIER_INFO[tier as keyof typeof TIER_INFO];
            const isCurrent = tier === subscription.subscriptionTier;
            const lowerIndex = ["BASIC", "MID"].indexOf(tier);
            const currentIndex = ["BASIC", "MID"].indexOf(subscription.subscriptionTier as string);
            const isLowerTier = currentIndex >= 0 && lowerIndex >= 0 && lowerIndex < currentIndex;
            const disabled = isCurrent || isUpgrading || subscription.isAccessDisabled || (subscription.subscriptionTier === "MID" && tier === "BASIC");

            return (
            <div
              key={tier}
              className={`p-lg rounded-3xl border-2 transition-all ${
                selectedTier === tier
                  ? "border-primary bg-primary-container bg-opacity-10"
                  : "border-outline-variant bg-surface-container-lowest"
              }`}
            >
              <h4 className="font-bold text-lg text-on-background">{t(lang, tierData.nameKey as any)}</h4>
              <p className="text-primary font-bold text-lg mt-sm">{tierData.price}</p>

              <ul className="mt-md space-y-sm">
                {tierData.features.map((feature, i) => (
                  <li key={i} className="flex items-center gap-sm text-sm text-on-surface">
                    <span className="material-symbols-outlined text-green-600" style={{ fontSize: "18px" }}>
                      check_circle
                    </span>
                    {t(lang, feature as any)}
                  </li>
                ))}
              </ul>

              <button
                onClick={() => {
                  if (disabled) return;
                  if (isLowerTier) handleDowngrade(tier);
                  else handleUpgrade(tier);
                }}
                disabled={disabled}
                className={`w-full mt-lg py-md rounded-xl font-bold transition-all ${
                  isCurrent ? "bg-surface-container text-on-surface cursor-default" : "bg-primary text-on-primary hover:bg-primary-hover"
                }`}
              >
                {processingTier === tier ? (
                  t(lang, "processing")
                ) : isCurrent ? (
                  t(lang, "currentPlan")
                ) : isLowerTier ? (
                  t(lang, "downgradeMonthEnd")
                ) : (
                  t(lang, "upgrade")
                )}
              </button>
            </div>
            );
          })}
        </div>
      </div>

      {/* Pricing Info */}
      <div className="p-lg rounded-3xl bg-surface-container-lowest border border-outline-variant">
        <h4 className="font-bold text-on-background mb-md">{t(lang, "pricingDetails")}</h4>
        <ul className="space-y-sm text-sm text-on-surface-variant">
          <li>• {t(lang, "pricing_upgrading")}</li>
          <li>• {t(lang, "pricing_downgrading")}</li>
          <li>• {t(lang, "pricing_gracePeriod")}</li>
          <li>• {t(lang, "pricing_nonpayment")}</li>
        </ul>
      </div>

      {/* Error / Success popup */}
      {(errorMessage || successMessage) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-md" style={{ backgroundColor: "rgba(0,0,0,0.4)" }}>
          <div className="w-[420px] max-w-full rounded-2xl p-lg" style={{ backgroundColor: "var(--color-surface-container-lowest)", boxShadow: "0 10px 30px rgba(0,0,0,0.2)" }}>
            <div className="mb-md">
              <h3 className="font-bold text-lg">{errorMessage ? t(lang, "dialogError") : t(lang, "dialogNotice")}</h3>
            </div>
            <div className="text-sm mb-lg" style={{ whiteSpace: "pre-wrap" }}>{errorMessage || successMessage}</div>
            <div className="flex justify-end">
              <button
                onClick={() => { setErrorMessage(null); setSuccessMessage(null); }}
                className="px-md py-sm rounded-lg bg-primary text-on-primary font-bold"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
