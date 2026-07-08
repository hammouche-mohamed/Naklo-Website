"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

interface OrderItem {
  name: string;
  qty: number;
  price: number;
}

interface OrderDetails {
  id: string;
  total: number;
  createdAt: string;
  table?: { number: string } | null;
  restaurant?: { name: string } | null;
  items: OrderItem[];
}

export default function ReceiptPage() {
  const { orderId } = useParams();
  const router = useRouter();
  const [order, setOrder] = useState<OrderDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchOrder = async () => {
      try {
        const res = await fetch(`/api/orders/${orderId}`);
        if (!res.ok) throw new Error("Order not found");
        const data = await res.json();
        setOrder(data.order);
        
        // Trigger printing automatically once loaded
        setTimeout(() => {
          window.print();
        }, 800);
      } catch (e) {
        setError("Could not load receipt. Order not found.");
      } finally {
        setLoading(false);
      }
    };
    if (orderId) {
      fetchOrder();
    }
  }, [orderId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-md">
        <div className="flex flex-col items-center gap-2">
          <span className="material-symbols-outlined animate-spin text-blue-600 text-3xl">progress_activity</span>
          <p className="text-gray-600 font-bold text-sm">Generating receipt...</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-md">
        <div className="bg-white p-lg rounded-2xl shadow-xl text-center max-w-sm">
          <span className="material-symbols-outlined text-red-500 text-4xl mb-2">error</span>
          <p className="font-bold text-lg text-gray-800">Error Loading Receipt</p>
          <p className="text-gray-500 text-sm mt-1 mb-md">{error}</p>
          <button onClick={() => router.back()} className="px-md py-sm bg-gray-800 text-white rounded-xl font-bold text-xs">
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const subtotal = order.total;
  const tax = Math.round(subtotal * 0.19); // 19% VAT
  const grandTotal = subtotal + tax;
  const restaurantName = order.restaurant?.name || "Naklo Restaurant";
  const tableName = order.table?.number ? `Table ${order.table.number}` : "Takeaway";
  const formattedDate = new Date(order.createdAt).toLocaleString("en-GB", {
    dateStyle: "short",
    timeStyle: "short",
  });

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
          <h1 className="text-xl font-bold uppercase tracking-widest mb-1">{restaurantName}</h1>
          <p className="text-[10px]">Algiers Branch</p>
        </div>

        <div className="border-t-2 border-dashed border-gray-300 my-2" />

        <div className="flex justify-between text-[10px] mb-1">
          <span>Date: {formattedDate}</span>
          <span>Order: #{order.id.slice(-6).toUpperCase()}</span>
        </div>
        <div className="flex justify-between text-[10px] mb-2">
          <span>Server: Staff</span>
          <span>Table: {tableName}</span>
        </div>

        <div className="border-t-2 border-dashed border-gray-300 my-2" />

        {/* Items Header */}
        <div className="flex justify-between font-bold mb-2">
          <span>QTY ITEM</span>
          <span>PRICE</span>
        </div>

        {/* Items List */}
        <div className="space-y-1 mb-4">
          {order.items.map((item, idx) => (
            <div key={idx} className="flex justify-between">
              <div className="flex gap-2">
                <span className="w-4">{item.qty}x</span>
                <span className="max-w-[140px] break-words uppercase">{item.name}</span>
              </div>
              <span>{(item.price * item.qty).toLocaleString()}</span>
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
          <span>{grandTotal.toLocaleString()} DZD</span>
        </div>

        {/* Footer */}
        <div className="text-center mt-6">
          <img 
            src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://naklo.com/receipt/${order.id}`} 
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
