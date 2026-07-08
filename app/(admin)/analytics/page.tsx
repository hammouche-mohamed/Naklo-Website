"use client";

import { useEffect, useState } from "react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar, Legend } from "recharts";

interface AnalyticsData {
  metrics: {
    totalRevenue: number;
    totalOrders: number;
    avgOrderValue: number;
    revenueTrend: number;
    ordersTrend: number;
    avgValueTrend: number;
  };
  revenueOverTime: Array<{ name: string; revenue: number; orders: number }>;
  salesByCategory: Array<{ name: string; value: number }>;
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const res = await fetch("/api/admin/dashboard/analytics");
        if (res.ok) {
          const result = await res.json();
          setData(result);
        }
      } catch (error) {
        console.error("Failed to fetch analytics:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchAnalytics();
  }, []);

  const stats = data ? [
    { 
      label: "Total Revenue", 
      value: `${Math.round(data.metrics.totalRevenue).toLocaleString()} DZD`, 
      trend: `${data.metrics.revenueTrend > 0 ? "+" : ""}${data.metrics.revenueTrend.toFixed(1)}%`, 
      positive: data.metrics.revenueTrend >= 0 
    },
    { 
      label: "Total Orders", 
      value: data.metrics.totalOrders.toString(), 
      trend: `${data.metrics.ordersTrend > 0 ? "+" : ""}${data.metrics.ordersTrend.toFixed(1)}%`, 
      positive: data.metrics.ordersTrend >= 0 
    },
    { 
      label: "Avg. Order Value", 
      value: `${Math.round(data.metrics.avgOrderValue).toLocaleString()} DZD`, 
      trend: `${data.metrics.avgValueTrend > 0 ? "+" : ""}${data.metrics.avgValueTrend.toFixed(1)}%`, 
      positive: data.metrics.avgValueTrend >= 0 
    },
  ] : [];

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: "36px" }}>
          progress_activity
        </span>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="h-full flex items-center justify-center">
        <p className="text-on-surface-variant">Failed to load analytics data</p>
      </div>
    );
  }
  return (
    <div className="h-full flex flex-col overflow-y-auto custom-scrollbar pr-sm">
      <div className="flex justify-between items-center mb-xl">
        <div>
          <h1 className="text-display-sm font-bold text-on-background">Analytics</h1>
          <p className="text-body-md mt-xs text-on-surface-variant">
            Deep insights into your restaurant's performance.
          </p>
        </div>
        <div className="flex gap-sm">
          <button className="px-md py-sm rounded-xl font-bold bg-surface-container-lowest border border-outline-variant text-sm">Last 7 Days</button>
          <button className="px-md py-sm rounded-xl font-bold text-white transition-all shadow-md flex items-center gap-xs text-sm"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>download</span>
            Export Report
          </button>
        </div>
      </div>

      {/* Top Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-lg mb-lg">
        {stats.map((stat, i) => (
          <div key={i} className="p-lg rounded-3xl bg-surface-container-lowest border border-outline-variant shadow-sm flex flex-col justify-between">
            <span className="font-label-md text-on-surface-variant uppercase tracking-wider">{stat.label}</span>
            <div className="mt-md flex items-end justify-between">
              <span className="text-display-sm font-bold text-on-background">{stat.value}</span>
              <span className={`font-bold text-sm flex items-center ${stat.positive ? "text-green-600" : "text-red-600"}`}>
                <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>
                  {stat.positive ? "trending_up" : "trending_down"}
                </span>
                {stat.trend}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Main Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-lg mb-lg">
        <div className="xl:col-span-2 p-lg rounded-3xl bg-surface-container-lowest border border-outline-variant shadow-sm h-[400px] flex flex-col">
          <h3 className="font-bold text-lg mb-md">Revenue Over Time</h3>
          <div className="flex-1 w-full min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.revenueOverTime} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-primary)" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="var(--color-primary)" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-outline-variant)" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "var(--color-on-surface-variant)" }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "var(--color-on-surface-variant)" }} dx={-10} tickFormatter={(v: number) => `${v/1000}k`} />
                <Tooltip 
                  contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 4px 20px rgba(0,0,0,0.1)" }}
                  formatter={(value) => [`${Number(value).toLocaleString()} DZD`, "Revenue"]}
                />
                <Area type="monotone" dataKey="revenue" stroke="var(--color-primary)" strokeWidth={3} fillOpacity={1} fill="url(#colorRevenue)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-1 p-lg rounded-3xl bg-surface-container-lowest border border-outline-variant shadow-sm h-[400px] flex flex-col">
          <h3 className="font-bold text-lg mb-md">Sales by Category</h3>
          <div className="flex-1 w-full min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.salesByCategory} layout="vertical" margin={{ top: 0, right: 0, left: 20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--color-outline-variant)" />
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "var(--color-on-surface-variant)", fontWeight: 700 }} />
                <Tooltip cursor={{ fill: "var(--color-surface-container)" }} contentStyle={{ borderRadius: "12px" }} />
                <Bar dataKey="value" fill="var(--color-secondary)" radius={[0, 4, 4, 0]} barSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
