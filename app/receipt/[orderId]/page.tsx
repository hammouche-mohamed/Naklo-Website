"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

// Mock data to print
const mockOrder = {
  restaurantName: "Dar Zitoun",
  address: "12 Rue Didouche Mourad, Algiers",
  phone: "+213 (0) 21 00 00 00",
  date: new Date().toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" }),
  cashier: "Sarah M.",
  table: "5",
  items: [
    { name: "Chorba Frik", qty: 2, price: 900 },
    { name: "Bourak Plate", qty: 1, price: 900 },
    { name: "Couscous Royal", qty: 1, price: 1500 },
    { name: "Tajine Zitoune", qty: 1, price: 1200 },
  ]
};

export default function ReceiptPage() {
  const { orderId } = useParams();
  const router = useRouter();

  useEffect(() => {
    // Automatically trigger print dialog on load
    const timer = setTimeout(() => {
      window.print();
    }, 500);
    return () => clearTimeout(timer);
  }, []);

  const subtotal = mockOrder.items.reduce((acc, item) => acc + item.price, 0);
  const tax = Math.round(subtotal * 0.19); // 19% VAT
  const total = subtotal + tax;

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-md print:bg-white print:p-0">
      
      {/* Action buttons (hidden when printing) */}
      <div className="fixed top-4 left-4 flex gap-sm print:hidden">
        <button 
          onClick={() => router.back()}
          className="px-md py-sm bg-gray-800 text-white rounded-lg font-bold flex items-center gap-xs"
        >
          <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>arrow_back</span>
          Back
        </button>
        <button 
          onClick={() => window.print()}
          className="px-md py-sm bg-blue-600 text-white rounded-lg font-bold flex items-center gap-xs"
        >
          <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>print</span>
          Print
        </button>
      </div>

      {/* The Receipt (80mm width standard) */}
      <div className="bg-white text-black w-full max-w-[300px] p-4 font-mono text-xs shadow-2xl print:shadow-none print:max-w-none print:w-[80mm] print:p-0 mx-auto">
        
        {/* Header */}
        <div className="text-center mb-4">
          <h1 className="text-xl font-bold uppercase tracking-widest mb-1">{mockOrder.restaurantName}</h1>
          <p className="text-[10px]">{mockOrder.address}</p>
          <p className="text-[10px]">{mockOrder.phone}</p>
        </div>

        <div className="border-t-2 border-dashed border-gray-300 my-2" />

        <div className="flex justify-between text-[10px] mb-1">
          <span>Date: {mockOrder.date}</span>
          <span>Order: #{orderId}</span>
        </div>
        <div className="flex justify-between text-[10px] mb-2">
          <span>Server: {mockOrder.cashier}</span>
          <span>Table: {mockOrder.table}</span>
        </div>

        <div className="border-t-2 border-dashed border-gray-300 my-2" />

        {/* Items Header */}
        <div className="flex justify-between font-bold mb-2">
          <span>QTY ITEM</span>
          <span>PRICE</span>
        </div>

        {/* Items List */}
        <div className="space-y-1 mb-4">
          {mockOrder.items.map((item, idx) => (
            <div key={idx} className="flex justify-between">
              <div className="flex gap-2">
                <span className="w-4">{item.qty}x</span>
                <span className="max-w-[140px] break-words uppercase">{item.name}</span>
              </div>
              <span>{item.price.toLocaleString()}</span>
            </div>
          ))}
        </div>

        <div className="border-t-2 border-dashed border-gray-300 my-2" />

        {/* Totals */}
        <div className="space-y-1 my-2">
          <div className="flex justify-between text-[10px]">
            <span>SUBTOTAL</span>
            <span>{subtotal.toLocaleString()} DZD</span>
          </div>
          <div className="flex justify-between text-[10px]">
            <span>VAT (19%)</span>
            <span>{tax.toLocaleString()} DZD</span>
          </div>
        </div>

        <div className="border-t-2 border-solid border-black my-2" />
        
        <div className="flex justify-between font-bold text-sm mb-4">
          <span>TOTAL</span>
          <span>{total.toLocaleString()} DZD</span>
        </div>

        {/* Footer */}
        <div className="text-center mt-6">
          <img 
            src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://naklo.com/receipt/${orderId}`} 
            alt="Receipt QR" 
            className="w-24 h-24 mx-auto mb-2 opacity-90"
          />
          <p className="text-[10px] mb-1">Scan for digital copy</p>
          <p className="font-bold text-[10px]">THANK YOU FOR YOUR VISIT!</p>
          <p className="text-[8px] mt-4 opacity-50">Powered by Naklo Food Tech</p>
        </div>

      </div>

      {/* Global CSS overrides for printing this specific page */}
      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          body * {
            visibility: hidden;
          }
          .print\\:hidden {
            display: none !important;
          }
          .bg-white {
            background-color: white !important;
          }
          .text-black {
            color: black !important;
          }
          div.max-w-\\[300px\\] {
            visibility: visible;
            position: absolute;
            left: 0;
            top: 0;
            width: 80mm !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          div.max-w-\\[300px\\] * {
            visibility: visible;
          }
          @page {
            margin: 0;
            size: 80mm auto;
          }
        }
      `}} />
    </div>
  );
}
