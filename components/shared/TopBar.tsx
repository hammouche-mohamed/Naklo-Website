"use client";

import { useState } from "react";

interface TopBarProps {
  restaurantName?: string;
  ownerRole?: string;
  ownerAvatar?: string;
}

export default function TopBar({
  restaurantName = "Dar Zitoun",
  ownerRole = "Restaurant Owner",
  ownerAvatar = "https://lh3.googleusercontent.com/aida-public/AB6AXuAiSSCxTo04QjjeKvZcU6q8vVMiIGSZHqJqgsefssCaRS4qX9GMSRNVY8-YoTjkihINbCrUD70SpnVUSK0FUzJCwvEwRyqMiC642ZNvkSE1GmENaAK7izwOomgN1V35SsUNQjdB8DrruChp7QiYW7TkOM1NI-Y0G9gz114LWq5Rh0RqxkPFBRzOuA_qJnZNHEVwO7sKEQ4jOQAdsGo3SriUO2Hh0Oeiw_8u8XXeN-3wtrdUqma1doZd7TvZb5bLR6jtZfW0XDmj9WIN",
}: TopBarProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <header className="flex justify-between items-center w-full h-[72px] px-xl sticky top-0 z-40"
      style={{
        backgroundColor: "rgba(247,249,255,0.95)",
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
        borderBottom: "1px solid var(--color-outline-variant)",
        height: "72px",
      }}>

      {/* Search */}
      <div className="flex items-center gap-lg">
        <div className="relative">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: "var(--color-on-surface-variant)", fontSize: "20px" }}>
            search
          </span>
          <input
            className="rounded-full text-body-md focus:outline-none transition-all"
            placeholder="Search orders, tables…"
            type="text"
            style={{
              backgroundColor: "var(--color-surface-container-low)",
              color: "var(--color-on-surface)",
              paddingLeft: "44px",
              paddingRight: "80px",
              paddingTop: "10px",
              paddingBottom: "10px",
              width: "320px",
              border: "1.5px solid transparent",
            }}
            onFocus={(e) => {
              e.currentTarget.style.border = "1.5px solid var(--color-primary)";
              e.currentTarget.style.backgroundColor = "var(--color-surface-container-lowest)";
            }}
            onBlur={(e) => {
              e.currentTarget.style.border = "1.5px solid transparent";
              e.currentTarget.style.backgroundColor = "var(--color-surface-container-low)";
            }}
          />
          {/* ⌘K hint */}
          <span className="absolute right-3 top-1/2 -translate-y-1/2 font-label-md text-xs px-xs py-[2px] rounded"
            style={{
              color: "var(--color-on-surface-variant)",
              opacity: 0.5,
              backgroundColor: "var(--color-surface-container)",
              fontSize: "11px",
            }}>
            ⌘K
          </span>
        </div>
      </div>

      {/* Actions + Profile */}
      <div className="flex items-center gap-lg">
        <div className="flex items-center gap-xs">
          {/* Notifications with badge */}
          <button className="relative p-sm rounded-xl transition-all hover:bg-surface-container-low group"
            style={{ color: "var(--color-on-surface-variant)" }}>
            <span className="material-symbols-outlined group-hover:text-primary transition-colors" style={{ fontSize: "22px" }}>
              notifications
            </span>
            {/* Unread badge */}
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full border-2 border-white"
              style={{ backgroundColor: "var(--color-error)" }} />
          </button>

          {/* Language */}
          <button className="p-sm rounded-xl transition-all hover:bg-surface-container-low group"
            style={{ color: "var(--color-on-surface-variant)" }}>
            <span className="material-symbols-outlined group-hover:text-primary transition-colors" style={{ fontSize: "22px" }}>
              translate
            </span>
          </button>

          {/* Dark mode */}
          <button className="p-sm rounded-xl transition-all hover:bg-surface-container-low group"
            style={{ color: "var(--color-on-surface-variant)" }}>
            <span className="material-symbols-outlined group-hover:text-primary transition-colors" style={{ fontSize: "22px" }}>
              dark_mode
            </span>
          </button>
        </div>

        {/* Divider */}
        <div className="w-px h-8" style={{ backgroundColor: "var(--color-outline-variant)" }} />

        {/* Profile */}
        <div className="flex items-center gap-md cursor-pointer group">
          <div className="text-right">
            <p className="font-label-md font-bold text-sm" style={{ color: "var(--color-on-surface)" }}>
              {restaurantName}
            </p>
            <p className="text-[11px] uppercase tracking-wider" style={{ color: "var(--color-on-surface-variant)", opacity: 0.6 }}>
              {ownerRole}
            </p>
          </div>
          {imgError ? (
            <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm"
              style={{ backgroundColor: "var(--color-primary)", color: "var(--color-on-primary)" }}>
              {restaurantName.charAt(0)}
            </div>
          ) : (
            <img
              alt="Owner Profile"
              className="w-10 h-10 rounded-full object-cover transition-transform group-hover:scale-105"
              src={ownerAvatar}
              onError={() => setImgError(true)}
              style={{ border: "2px solid var(--color-primary-fixed)" }}
            />
          )}
        </div>
      </div>
    </header>
  );
}
