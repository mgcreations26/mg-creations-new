"use client";

import { useState } from "react";
import { Sparkles, Check, Copy, ArrowRight } from "lucide-react";

export default function NewsletterForm() {
  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [copied, setCopied] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;

    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: firstName.trim() || undefined,
          email: email.trim(),
          source: "Footer Newsletter",
        }),
      });

      const raw = await res.text();
      let data: { error?: string; couponCode?: string } = {};
      try {
        data = JSON.parse(raw);
      } catch {
        // Non-JSON response fallback
      }

      if (!res.ok || !data.couponCode) {
        throw new Error(data.error || "Unable to subscribe. Please try again.");
      }

      setCouponCode(data.couponCode);
      setFirstName("");
      setEmail("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to subscribe. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    if (!couponCode) return;
    try {
      await navigator.clipboard.writeText(couponCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <div className="mb-14 rounded-3xl border border-[#e0bfb8]/60 bg-white p-6 sm:p-8 shadow-sm">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#ffdad3]/70 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#8b1a02] mb-2">
            <Sparkles className="w-3.5 h-3.5 text-[#a93017]" />
            <span>Studio Insider Perk</span>
          </div>
          <h3 className="font-serif text-2xl font-bold text-[#1f1b17]">
            Get 10% Off Your First Order
          </h3>
          <p className="mt-1.5 text-sm text-[#59413c]">
            Join our studio list for fresh drops, seasonal themes, and your instant{" "}
            <span className="font-bold text-[#a93017]">WELCOME10</span> discount code.
          </p>
        </div>

        <div className="lg:col-span-7">
          {couponCode ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-[#a93017]/30 bg-[#fff8f5] px-5 py-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#a93017]">
                  You&apos;re In — 10% Off Unlocked
                </p>
                <p className="mt-0.5 text-sm text-[#59413c]">
                  Use code <strong className="text-[#1f1b17] tracking-wider">{couponCode}</strong> at checkout.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#a93017] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#cb482c] transition-colors cursor-pointer shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? "Copied" : `Copy ${couponCode}`}</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
              <label htmlFor="newsletter-first-name" className="sr-only">
                First name
              </label>
              <input
                id="newsletter-first-name"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="First name (optional)"
                maxLength={80}
                className="sm:w-44 rounded-full border border-[#e0bfb8] bg-[#fffaf5] px-4 py-3 text-sm text-[#1f1b17] placeholder:text-[#8d716b] focus:border-[#a93017] focus:outline-none"
              />
              <label htmlFor="newsletter-email" className="sr-only">
                Email address
              </label>
              <input
                id="newsletter-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                maxLength={254}
                className="flex-1 rounded-full border border-[#e0bfb8] bg-[#fffaf5] px-4 py-3 text-sm text-[#1f1b17] placeholder:text-[#8d716b] focus:border-[#a93017] focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#a93017] px-6 py-3 text-xs font-bold uppercase tracking-wider text-white shadow-sm hover:bg-[#cb482c] disabled:opacity-60 disabled:cursor-not-allowed transition-all cursor-pointer shrink-0"
              >
                <span>{loading ? "Joining..." : "Unlock 10% Off"}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          )}
          {error && (
            <p role="alert" className="mt-2 text-xs font-semibold text-red-700">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
