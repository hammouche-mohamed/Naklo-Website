"use client";

import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar, Legend } from "recharts";

const revenueData = [
  { name: "Mon", revenue: 45000, orders: 12 },
  { name: "Tue", revenue: 52000, orders: 18 },
  { name: "Wed", revenue: 38000, orders: 9 },
  { name: "Thu", revenue: 65000, orders: 24 },
  { name: "Fri", revenue: 110000, orders: 45 },
  { name: "Sat", revenue: 135000, orders: 55 },
  { name: "Sun", revenue: 98000, orders: 38 },
];

const categoryData = [
  { name: "Mains", value: 65 },
  { name: "Starters", value: 25 },
  { name: "Drinks", value: 45 },
  { name: "Desserts", value: 15 },
];

export default function AnalyticsPage() {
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
        {[
          { label: "Total Revenue", value: "543,000 DZD", trend: "+12.5%", positive: true },
          { label: "Total Orders", value: "201", trend: "+5.2%", positive: true },
          { label: "Avg. Order Value", value: "2,701 DZD", trend: "-1.1%", positive: false },
        ].map((stat, i) => (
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
              <AreaChart data={revenueData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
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
              <BarChart data={categoryData} layout="vertical" margin={{ top: 0, right: 0, left: 20, bottom: 0 }}>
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
