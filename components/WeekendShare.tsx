"use client";
import { useState } from "react";
import { FaWhatsapp, FaTelegram } from "react-icons/fa";

/** Share this weekend's list on WhatsApp/Telegram, or copy it. */
export function WeekendShare({ message, url }: { message: string; url: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }
  return (
    <div className="flex flex-wrap justify-center gap-2">
      <a
        href={"https://wa.me/?text=" + encodeURIComponent(message)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-2 bg-green-600 text-[#fff] px-5 py-2.5 rounded-full text-sm font-bold hover:bg-green-700 transition">
        <FaWhatsapp className="text-lg" /> Share on WhatsApp
      </a>
      <a
        href={"https://t.me/share/url?url=" + encodeURIComponent(url) + "&text=" + encodeURIComponent(message)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-2 border border-gray-200 text-gray-900 px-5 py-2.5 rounded-full text-sm font-semibold hover:bg-gray-50 transition">
        <FaTelegram className="text-lg" /> Telegram
      </a>
      <button
        type="button"
        onClick={copy}
        className="border border-gray-200 text-gray-900 px-5 py-2.5 rounded-full text-sm font-semibold hover:bg-gray-50 transition">
        {copied ? "Copied ✓" : "Copy list"}
      </button>
    </div>
  );
}
