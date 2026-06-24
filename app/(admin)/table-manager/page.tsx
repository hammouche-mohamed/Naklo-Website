"use client";

import { useState } from "react";

type TableStatus = "available" | "occupied" | "cleaning";

interface Table {
  id: string;
  number: string;
  status: TableStatus;
  capacity: number;
  timeSeated?: string;
  bill?: string;
  x: number; // grid column
  y: number; // grid row
  w: number; // width in cells
  h: number; // height in cells
}

const mockTables: Table[] = [
  { id: "t1", number: "01", status: "occupied", capacity: 4, timeSeated: "45m", bill: "3,400 DZD", x: 1, y: 1, w: 2, h: 2 },
  { id: "t2", number: "02", status: "available", capacity: 2, x: 1, y: 4, w: 1, h: 2 },
  { id: "t3", number: "03", status: "available", capacity: 2, x: 2, y: 4, w: 1, h: 2 },
  { id: "t4", number: "04", status: "cleaning", capacity: 6, x: 4, y: 1, w: 3, h: 2 },
  { id: "t5", number: "05", status: "occupied", capacity: 4, timeSeated: "12m", bill: "1,200 DZD", x: 4, y: 4, w: 2, h: 2 },
  { id: "t6", number: "VIP", status: "occupied", capacity: 8, timeSeated: "1h 15m", bill: "12,500 DZD", x: 7, y: 1, w: 3, h: 3 },
  { id: "t7", number: "07", status: "available", capacity: 4, x: 8, y: 5, w: 2, h: 2 },
];

export default function TableManagerPage() {
  const [tables, setTables] = useState(mockTables);
  const [showQRs, setShowQRs] = useState(false);

  const getStatusColor = (status: TableStatus) => {
    switch (status) {
      case "available": return { bg: "rgba(22,163,74,0.1)", border: "#16a34a", text: "#15803d" };
      case "occupied": return { bg: "rgba(254,165,32,0.15)", border: "#fea520", text: "#9e3d00" };
      case "cleaning": return { bg: "rgba(59,130,246,0.1)", border: "#3b82f6", text: "#1d4ed8" };
    }
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex justify-between items-center mb-xl">
        <div>
          <h1 className="text-display-sm font-bold" style={{ color: "var(--color-on-background)" }}>
            Floor Plan
          </h1>
          <p className="text-body-md mt-xs" style={{ color: "var(--color-on-surface-variant)" }}>
            Live view of table occupancy and restaurant layout.
          </p>
        </div>
        
        <div className="flex items-center gap-md">
          {/* Legend */}
          <div className="flex items-center gap-md px-md py-sm rounded-xl" style={{ backgroundColor: "var(--color-surface-container)" }}>
            <div className="flex items-center gap-xs">
              <span className="w-3 h-3 rounded-full bg-green-500" />
              <span className="text-label-md" style={{ color: "var(--color-on-surface)" }}>Available</span>
            </div>
            <div className="flex items-center gap-xs">
              <span className="w-3 h-3 rounded-full bg-amber-500" />
              <span className="text-label-md" style={{ color: "var(--color-on-surface)" }}>Occupied</span>
            </div>
            <div className="flex items-center gap-xs">
              <span className="w-3 h-3 rounded-full bg-blue-500" />
              <span className="text-label-md" style={{ color: "var(--color-on-surface)" }}>Cleaning</span>
            </div>
          </div>
          
          <button 
            onClick={() => setShowQRs(!showQRs)}
            className="px-md py-sm rounded-xl font-bold flex items-center gap-xs transition-all hover:bg-surface-container-high"
            style={{ border: "1px solid var(--color-outline-variant)", color: "var(--color-on-surface)" }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>qr_code_2</span>
            {showQRs ? "Hide QR Codes" : "Generate QR Codes"}
          </button>
          <button className="px-lg py-sm rounded-xl font-bold transition-all hover:bg-surface-container-high"
            style={{ border: "1px solid var(--color-outline-variant)", color: "var(--color-on-surface)" }}>
            Edit Layout
          </button>
        </div>
      </div>

      {/* Floor Plan Grid or QR Code Grid */}
      {showQRs ? (
        <div className="flex-1 rounded-3xl overflow-auto bg-surface-container-lowest border border-outline-variant p-xl">
          <div className="flex justify-between items-center mb-lg print:hidden">
            <h2 className="text-xl font-bold text-on-surface">Printable Table QR Codes</h2>
            <button onClick={() => window.print()} className="px-md py-sm rounded-lg bg-primary text-white font-bold flex items-center gap-2" style={{ background: "var(--color-primary)" }}>
              <span className="material-symbols-outlined text-sm">print</span> Print
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-xl">
            {tables.map(table => (
              <div key={table.id} className="flex flex-col items-center justify-center p-md border-2 border-dashed border-outline-variant rounded-xl print:border-solid print:border-black print:page-break-inside-avoid">
                <img 
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://naklo.com/scan/${table.id}`} 
                  alt={`QR for Table ${table.number}`} 
                  className="w-32 h-32 mb-4"
                />
                <span className="font-bold text-lg text-on-surface">Table {table.number}</span>
                <span className="text-xs text-on-surface-variant">naklo.com/scan/{table.id}</span>
              </div>
            ))}
          </div>
          {/* Print specific styles */}
          <style dangerouslySetInnerHTML={{__html: `
            @media print {
              body * { visibility: hidden; }
              .print\\:hidden { display: none !important; }
              .grid.grid-cols-2 { visibility: visible; position: absolute; left: 0; top: 0; width: 100%; grid-template-columns: repeat(4, 1fr) !important; gap: 20px !important; }
              .grid.grid-cols-2 * { visibility: visible; }
            }
          `}} />
        </div>
      ) : (
        <div className="flex-1 rounded-3xl overflow-hidden relative" style={{ backgroundColor: "var(--color-surface-container-lowest)", border: "1px solid var(--color-outline-variant)" }}>
          {/* Background Grid Pattern */}
        <div className="absolute inset-0 opacity-20 pointer-events-none" 
             style={{ backgroundImage: "radial-gradient(var(--color-on-surface-variant) 1px, transparent 1px)", backgroundSize: "40px 40px" }} />
             
        <div className="absolute inset-0 p-xl overflow-auto custom-scrollbar">
          <div className="relative min-w-[800px] h-[600px] grid"
               style={{ gridTemplateColumns: "repeat(12, 80px)", gridTemplateRows: "repeat(8, 80px)", gap: "16px" }}>
            
            {tables.map(table => {
              const colors = getStatusColor(table.status);
              return (
                <div
                  key={table.id}
                  className="rounded-2xl flex flex-col p-sm transition-all hover:scale-105 cursor-pointer shadow-sm relative overflow-hidden group"
                  style={{
                    gridColumn: `${table.x} / span ${table.w}`,
                    gridRow: `${table.y} / span ${table.h}`,
                    backgroundColor: colors.bg,
                    border: `2px solid ${colors.border}`,
                  }}
                >
                  <div className="flex justify-between items-start mb-auto">
                    <span className="font-display-md font-bold" style={{ color: colors.text, fontSize: "20px" }}>
                      {table.number}
                    </span>
                    <div className="flex gap-xs items-center opacity-60" style={{ color: colors.text }}>
                      <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>person</span>
                      <span className="text-label-md font-bold">{table.capacity}</span>
                    </div>
                  </div>

                  {table.status === "occupied" && (
                    <div className="mt-auto">
                      <p className="text-xs font-bold opacity-80" style={{ color: colors.text }}>
                        {table.timeSeated}
                      </p>
                      <p className="font-price-display font-bold truncate mt-[2px]" style={{ color: colors.text, fontSize: "13px" }}>
                        {table.bill}
                      </p>
                    </div>
                  )}

                  {table.status === "cleaning" && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <span className="material-symbols-outlined animate-pulse" style={{ fontSize: "32px", color: colors.text, opacity: 0.5 }}>
                        cleaning_services
                      </span>
                    </div>
                  )}
                  
                  {/* Hover Actions */}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-sm rounded-xl">
                    <button className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-black hover:scale-110 transition-transform">
                      <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>edit</span>
                    </button>
                    <button className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-black hover:scale-110 transition-transform">
                      <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>receipt_long</span>
                    </button>
                  </div>
                </div>
              );
            })}
            
          </div>
        </div>
        </div>
      )}
    </div>
  );
}
