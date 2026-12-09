'use client';
import React, { useState, useEffect } from 'react';

declare global {
  interface Window {
    Razorpay: any;
  }
}

const BOOK_TITLE =
  "Intellectual Sycophancy in the Era of Stooges: A Review of Teltumbde's Iconoclast";
const BOOK_AUTHOR = 'Devendra Kale';
const BOOK_PRICE = 300;
const SHIPPING_CHARGE = 50;

async function postJsonFunction(apiPath: string, fallbackPath: string, payload: unknown) {
  const res = await fetch(apiPath, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const text = await res.text();
  if (text.trim().startsWith('<!DOCTYPE') || text.trim().startsWith('<html')) {
    const fallbackRes = await fetch(fallbackPath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const fallbackData = await parseJsonOrThrow(fallbackRes);
    return { ok: fallbackRes.ok, data: fallbackData };
  }

  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Server returned an unexpected response. Ensure Netlify Functions are active.');
  }

  return { ok: res.ok, data };
}

async function parseJsonOrThrow(res: Response) {
  const txt = await res.text();
  try {
    return JSON.parse(txt);
  } catch {
    throw new Error('Functions endpoint not reachable. Please try again shortly.');
  }
}

export default function Page() {
  // --- ORDER & FORM STATE ---
  const [quantity, setQuantity] = useState<number>(1);
  const [fullName, setFullName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [streetAddress, setStreetAddress] = useState<string>('');
  const [city, setCity] = useState<string>('');
  const [stateName, setStateName] = useState<string>('');
  const [pincode, setPincode] = useState<string>('');

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [confirmationModal, setConfirmationModal] = useState<{
    open: boolean;
    customerName: string;
    customerEmail: string;
    paymentId: string;
    orderId: string;
    totalPaid: number;
    qty: number;
  } | null>(null);

  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
    paymentId?: string;
    orderId?: string;
  } | null>(null);

  const subtotal = BOOK_PRICE * quantity;
  const totalAmount = subtotal + SHIPPING_CHARGE;

  // --- LOAD RAZORPAY CHECKOUT.JS ---
  useEffect(() => {
    if (document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]')) {
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    document.body.appendChild(script);
  }, []);

  // --- LOCK BODY SCROLL WHEN CONFIRMATION POPUP IS OPEN ---
  useEffect(() => {
    document.body.style.overflow = confirmationModal?.open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [confirmationModal?.open]);

  const validateForm = (): string | null => {
    if (!fullName.trim()) return 'Please enter your full name.';
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return 'Please enter a valid email address.';
    }
    const digitsOnlyPhone = phone.replace(/\D/g, '');
    if (digitsOnlyPhone.length < 10) {
      return 'Please enter a valid 10-digit contact number.';
    }
    if (!streetAddress.trim()) return 'Please enter your complete street / house address.';
    if (!city.trim()) return 'Please enter your city / town.';
    if (!stateName.trim()) return 'Please enter your state.';
    if (!/^\d{6}$/.test(pincode.trim())) {
      return 'Please enter a valid 6-digit PIN code.';
    }
    return null;
  };

  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    const validationError = validateForm();
    if (validationError) {
      setStatusMessage({ type: 'error', text: validationError });
      return;
    }

    if (!window.Razorpay) {
      setStatusMessage({
        type: 'error',
        text: 'Razorpay checkout is still loading. Please wait a second and try again.',
      });
      return;
    }

    const razorpayKey = import.meta.env.VITE_RAZORPAY_KEY_ID;
    if (!razorpayKey) {
      setStatusMessage({
        type: 'error',
        text: 'Razorpay Key ID is missing in environment configuration.',
      });
      return;
    }

    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();
    const formattedShippingAddress = `${streetAddress.trim()}, ${city.trim()}, ${stateName.trim()} - ${pincode.trim()}`;

    setIsProcessing(true);

    try {
      const { ok, data: orderData } = await postJsonFunction(
        '/api/create-order',
        '/.netlify/functions/create-order',
        {
          amount: Math.round(totalAmount * 100),
          currency: 'INR',
          receipt: `bodhipress_book_${Date.now()}`,
          notes: {
            source_site: 'bodhipress.org',
            book_title: BOOK_TITLE,
            quantity: String(quantity),
            book_subtotal_inr: String(subtotal),
            shipping_inr: String(SHIPPING_CHARGE),
            customer_name: cleanName,
            customer_email: cleanEmail,
            customer_phone: cleanPhone,
            shipping_address: formattedShippingAddress,
            city: city.trim(),
            state: stateName.trim(),
            pincode: pincode.trim(),
          },
        }
      );

      if (!ok || !orderData?.order_id) {
        throw new Error(orderData?.error || 'Could not initiate order.');
      }

      const options: Record<string, any> = {
        key: razorpayKey,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        order_id: orderData.order_id,
        name: 'Bodhi Press Foundation',
        description: `${BOOK_TITLE} (Qty: ${quantity})`,
        prefill: {
          name: cleanName,
          email: cleanEmail,
          contact: cleanPhone,
        },
        notes: {
          source_site: 'bodhipress.org',
          book_title: BOOK_TITLE,
          quantity: String(quantity),
          customer_name: cleanName,
          customer_email: cleanEmail,
          customer_phone: cleanPhone,
          shipping_address: formattedShippingAddress,
        },
        theme: {
          color: '#1d4ed8',
        },
        modal: {
          ondismiss: () => {
            setIsProcessing(false);
            setStatusMessage({
              type: 'info',
              text: 'Payment window closed before completion. No amount was charged.',
            });
          },
        },
        handler: async (response: {
          razorpay_payment_id: string;
          razorpay_order_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const { ok: verifyOk, data: verifyData } = await postJsonFunction(
              '/api/verify-payment',
              '/.netlify/functions/verify-payment',
              {
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
              }
            );

            if (!verifyOk || !verifyData?.verified) {
              throw new Error(verifyData?.error || 'Payment signature verification failed.');
            }

            setStatusMessage({
              type: 'success',
              text: "Order confirmed! You'll receive the book in 7 days' time and get updates on shipment via email.",
              paymentId: response.razorpay_payment_id,
              orderId: response.razorpay_order_id,
            });

            setConfirmationModal({
              open: true,
              customerName: cleanName,
              customerEmail: cleanEmail,
              paymentId: response.razorpay_payment_id,
              orderId: response.razorpay_order_id,
              totalPaid: totalAmount,
              qty: quantity,
            });
          } catch (verifyErr: any) {
            setStatusMessage({
              type: 'error',
              text:
                verifyErr.message ||
                'Payment verification failed. Please save your Payment ID and contact us.',
              paymentId: response.razorpay_payment_id,
            });
          } finally {
            setIsProcessing(false);
          }
        },
      };

      const rzp = new window.Razorpay(options);

      rzp.on('payment.failed', (response: any) => {
        setIsProcessing(false);
        setStatusMessage({
          type: 'error',
          text: `Payment failed: ${
            response?.error?.description || 'Transaction could not be completed.'
          }`,
        });
      });

      rzp.open();
    } catch (err: any) {
      setIsProcessing(false);
      setStatusMessage({
        type: 'error',
        text: err.message || 'Unable to start Razorpay checkout.',
      });
    }
  };

  return (
    <div className="relative min-h-screen bg-gradient-to-b from-slate-50 via-blue-50/30 to-slate-100/80 text-gray-800 overflow-x-hidden">
      {/* Ambient Anamorphic Light Streaks */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-28 left-1/2 -translate-x-1/2 w-[145%] h-52 bg-gradient-to-r from-transparent via-blue-400/15 to-transparent blur-3xl -rotate-3" />
        <div className="absolute top-[35%] -left-24 w-[95%] h-40 bg-gradient-to-r from-indigo-400/10 via-cyan-300/15 to-transparent blur-3xl rotate-2" />
        <div className="absolute bottom-[12%] -right-24 w-[90%] h-44 bg-gradient-to-l from-blue-500/10 via-sky-300/15 to-transparent blur-3xl -rotate-2" />
      </div>

      <section className="relative z-10 max-w-6xl mx-auto px-6 py-8 sm:py-12 md:py-14">
        {/* Back Link */}
        <div className="mb-6">
          <a
            href="/"
            className="inline-flex items-center text-sm font-bold text-blue-700 hover:text-blue-900 transition"
          >
            &larr; Back to Bodhi Press
          </a>
        </div>

        {/* TOP GRID: BOOK COVER & SUMMARY (LEFT) + SHIPPING FORM (RIGHT) */}
        <div className="grid lg:grid-cols-12 gap-8 md:gap-10 items-start">
          {/* LEFT COLUMN: BOOK EDITION CARD & ORDER SUMMARY (5 cols) */}
          <div className="lg:col-span-5 rounded-3xl border border-white/80 bg-white/75 backdrop-blur-2xl p-6 sm:p-7 shadow-[0_24px_70px_rgba(15,23,42,0.08)] relative overflow-hidden min-w-0">
            <div className="pointer-events-none absolute -top-10 inset-x-8 h-16 bg-gradient-to-r from-transparent via-cyan-400/20 to-transparent blur-xl" />

            <div className="relative z-10">
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className="inline-block rounded-full border border-blue-200/80 bg-blue-50/80 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-blue-700">
                  Order Summary
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                  Rs. 350/-
                </span>
              </div>

              {/* Strictly Constrained Cover Preview */}
              <div className="flex flex-col sm:flex-row lg:flex-col items-center sm:items-start lg:items-center gap-4 mb-6 pb-6 border-b border-slate-200/80">
                <div className="w-32 sm:w-36 aspect-[2/3] shrink-0 overflow-hidden rounded-lg border border-slate-200/90 bg-white shadow-md flex items-center justify-center p-1.5">
                  <img
                    src="/images/book-intellectual-sycophancy.jpg"
                    alt={BOOK_TITLE}
                    className="max-h-full max-w-full w-auto h-auto object-contain block"
                  />
                </div>
                <div className="min-w-0 flex-1 text-center sm:text-left lg:text-center">
                  <h2 className="font-serif font-bold text-lg sm:text-xl text-gray-900 leading-snug break-words">
                    {BOOK_TITLE}
                  </h2>
                  <p className="text-xs sm:text-sm font-medium text-gray-600 mt-1.5">
                    {BOOK_AUTHOR}
                  </p>
                  <p className="text-xs text-blue-700 font-semibold mt-1">
                    Bodhi Press &bull; October 2026
                  </p>
                </div>
              </div>

              {/* Quantity Selector */}
              <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white/80 px-4 py-3 mb-5">
                <span className="text-sm font-semibold text-gray-800">Quantity</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-8 h-8 rounded-lg border border-slate-300 bg-white text-gray-800 font-bold hover:bg-slate-100 transition cursor-pointer"
                    aria-label="Decrease quantity"
                  >
                    &minus;
                  </button>
                  <span className="w-6 text-center font-bold text-gray-900">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                    className="w-8 h-8 rounded-lg border border-slate-300 bg-white text-gray-800 font-bold hover:bg-slate-100 transition cursor-pointer"
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Price Breakdown */}
              <div className="space-y-2.5 border-t border-slate-200/80 pt-4 text-sm">
                <div className="flex justify-between text-gray-600">
                  <span>
                    Book Price (₹{BOOK_PRICE} &times; {quantity})
                  </span>
                  <span className="font-semibold text-gray-900">₹{subtotal}</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>Shipping Charges</span>
                  <span className="font-semibold text-gray-900">₹{SHIPPING_CHARGE}</span>
                </div>
                <div className="flex justify-between items-baseline border-t border-slate-200/80 pt-3 mt-3">
                  <span className="text-base font-bold text-gray-900">Total Payable</span>
                  <span className="text-2xl font-bold text-blue-700">Rs. {totalAmount}/-</span>
                </div>
              </div>

              {/* Product Details Block */}
              <div className="mt-5 rounded-2xl border border-white/80 bg-white/65 p-4 text-xs">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-blue-700 mb-3">
                  Product Details
                </p>
                <div className="grid grid-cols-2 gap-y-2.5 gap-x-3">
                  <div>
                    <span className="text-gray-500 block text-[11px]">Publisher</span>
                    <span className="font-semibold text-gray-900">Bodhi Press</span>
                  </div>
                  <div>
                    <span className="text-gray-500 block text-[11px]">Format</span>
                    <span className="font-semibold text-gray-900">Paperback</span>
                  </div>
                  <div>
                    <span className="text-gray-500 block text-[11px]">Language</span>
                    <span className="font-semibold text-gray-900">English</span>
                  </div>
                  <div>
                    <span className="text-gray-500 block text-[11px]">Publication Date</span>
                    <span className="font-semibold text-gray-900">October 2026</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: SHIPPING DETAILS FORM (7 cols) */}
          <div className="lg:col-span-7 rounded-3xl border border-white/80 bg-white/75 backdrop-blur-2xl p-6 sm:p-10 shadow-[0_24px_70px_rgba(15,23,42,0.08)] relative overflow-hidden min-w-0">
            <div className="pointer-events-none absolute -top-12 inset-x-10 h-20 bg-gradient-to-r from-blue-500/15 via-cyan-400/20 to-indigo-500/15 blur-2xl" />

            <div className="relative z-10">
              <h1 className="text-2xl sm:text-4xl font-serif font-bold text-gray-900 mb-2">
                Shipping &amp; Order Details
              </h1>
              <p className="text-sm text-gray-600 mb-6">
                Enter your delivery details below to complete your order securely via Razorpay.
              </p>

              {/* Status Alert Banner */}
              {statusMessage && (
                <div
                  className={`mb-6 rounded-2xl p-4 text-sm leading-relaxed border ${
                    statusMessage.type === 'success'
                      ? 'bg-emerald-50/90 text-emerald-950 border-emerald-200'
                      : statusMessage.type === 'error'
                      ? 'bg-rose-50/90 text-rose-950 border-rose-200'
                      : 'bg-blue-50/90 text-blue-950 border-blue-200'
                  }`}
                >
                  <p className="font-semibold">{statusMessage.text}</p>
                  {statusMessage.paymentId && (
                    <p className="text-xs mt-1.5 font-mono break-all">
                      Payment ID: {statusMessage.paymentId}
                      {statusMessage.orderId ? ` • Order ID: ${statusMessage.orderId}` : ''}
                    </p>
                  )}
                </div>
              )}

              <form onSubmit={handleOrderSubmit} className="space-y-4">
                {/* Full Name */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                    Full Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter your full name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300/90 bg-white/90 px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-700 focus:outline-none"
                  />
                </div>

                {/* Email & Contact Number */}
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                      Email Address <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-slate-300/90 bg-white/90 px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                      Contact Number <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="+91 98765 43210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full rounded-xl border border-slate-300/90 bg-white/90 px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Street / House Address */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                    Shipping Address (House/Flat No., Street, Landmark){' '}
                    <span className="text-rose-600">*</span>
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="House/Flat No., Building, Street, Area, Landmark"
                    value={streetAddress}
                    onChange={(e) => setStreetAddress(e.target.value)}
                    className="w-full rounded-xl border border-slate-300/90 bg-white/90 px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-700 focus:outline-none"
                  />
                </div>

                {/* City, State, PIN Code */}
                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                      City / Town <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="City"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full rounded-xl border border-slate-300/90 bg-white/90 px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                      State <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="State"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="w-full rounded-xl border border-slate-300/90 bg-white/90 px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                      PIN Code <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      placeholder="6-digit PIN"
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                      className="w-full rounded-xl border border-slate-300/90 bg-white/90 px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Submit CTA */}
                <div className="pt-3">
                  <button
                    type="submit"
                    disabled={isProcessing}
                    className="w-full bg-gradient-to-r from-blue-800 via-blue-700 to-indigo-700 hover:from-blue-900 hover:to-indigo-800 disabled:opacity-60 text-white font-bold py-4 px-8 rounded-xl shadow-[0_12px_28px_rgba(29,78,216,0.3)] border border-white/25 text-base uppercase tracking-wide transition-all transform hover:-translate-y-0.5 cursor-pointer"
                  >
                    {isProcessing ? 'Initiating Payment...' : `Proceed to Pay Rs. ${totalAmount}/-`}
                  </button>
                  <p className="text-[11px] text-center text-gray-500 mt-3">
                    Secured by Razorpay &bull; Supports UPI, Cards, NetBanking &amp; Wallets
                  </p>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* BOTTOM EDITORIAL SECTION: ABOUT THE BOOK, KEY HIGHLIGHTS & ABOUT THE AUTHOR */}
        <div className="mt-10 rounded-3xl border border-white/80 bg-white/75 backdrop-blur-2xl p-6 sm:p-10 shadow-[0_24px_70px_rgba(15,23,42,0.07)] relative overflow-hidden">
          <div className="pointer-events-none absolute -top-10 inset-x-10 h-16 bg-gradient-to-r from-transparent via-blue-400/20 to-transparent blur-2xl" />

          <div className="relative z-10 space-y-8">
            {/* About the Book */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700 mb-3">
                About the Book
              </h3>
              <div className="space-y-4 text-sm sm:text-base text-gray-700 leading-relaxed">
                <p>
                  <strong className="text-gray-900">Intellectual Sycophancy in the Era of Stooges</strong> is a direct, chapter-by-chapter rebuttal to Anand Teltumbde’s <em>Iconoclast</em>. Writing as an independent voice outside academia, Devendra Kale challenges the ongoing academicization and misrepresentation of Dr. B. R. Ambedkar’s legacy.
                </p>
                <p>
                  The book tackles class-reductionist readings of caste, refutes attempts to reduce Ambedkar’s philosophy to Western pragmatism, and exposes the performative reformism of the Right. Re-examining key historical moments—from the Mahad and Nasik Satyagrahas to the transformative scope of conversion to Buddhism—it provides an uncompromising defense of independent Dalit agency.
                </p>
              </div>
            </div>

            {/* Key Highlights */}
            <div className="rounded-2xl border border-white/85 bg-white/65 backdrop-blur-xl p-5 sm:p-6">
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700 mb-4">
                Key Highlights
              </h3>
              <ul className="grid sm:grid-cols-2 gap-3.5 text-xs sm:text-sm text-gray-700">
                <li className="rounded-xl border border-slate-200/80 bg-white/80 p-3.5">
                  <strong className="text-gray-900 block mb-1">Direct Counter-Narrative</strong>
                  A systematic response to Anand Teltumbde’s <em>Iconoclast</em>.
                </li>
                <li className="rounded-xl border border-slate-200/80 bg-white/80 p-3.5">
                  <strong className="text-gray-900 block mb-1">Defense of Autonomous Politics</strong>
                  Exposes attempts by privileged intellectual elites to appropriate Dalit movements.
                </li>
                <li className="rounded-xl border border-slate-200/80 bg-white/80 p-3.5">
                  <strong className="text-gray-900 block mb-1">Critique of Left and Right</strong>
                  Unmasks Left class-reductionism and the tokenistic reformism of Hindutva ideologues.
                </li>
                <li className="rounded-xl border border-slate-200/80 bg-white/80 p-3.5">
                  <strong className="text-gray-900 block mb-1">Indigenous Intellectual Roots</strong>
                  Traces Ambedkar’s philosophy to the lineage of Buddha, Kabir, and Jotirao Phule.
                </li>
              </ul>
            </div>

            {/* About the Author */}
            <div className="rounded-2xl border border-blue-900/10 bg-blue-50/45 backdrop-blur-md p-4 sm:p-5 text-xs sm:text-sm text-gray-700 leading-relaxed">
              <span className="font-bold text-blue-900">About the Author: </span>
              Devendra Kale is an engineering professional and independent writer in the Ambedkarite tradition.
            </div>
          </div>
        </div>
      </section>

      {/* --- POST-PAYMENT CONFIRMATION POPUP --- */}
      {confirmationModal?.open && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-md">
          <div className="relative w-full max-w-md rounded-3xl border border-white/60 bg-white/95 backdrop-blur-2xl p-6 sm:p-8 shadow-[0_25px_80px_rgba(15,23,42,0.45)] overflow-hidden">
            <div className="pointer-events-none absolute -top-8 inset-x-0 h-20 bg-gradient-to-r from-blue-500/20 via-cyan-300/30 to-indigo-500/20 blur-xl" />

            <div className="relative z-10 text-center">
              <div className="mx-auto mb-4 w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center text-xl font-bold border border-emerald-200">
                &#10003;
              </div>

              <span className="inline-block rounded-full bg-blue-100/80 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-blue-700 mb-2">
                Order Confirmed
              </span>

              <h3 className="text-2xl font-serif font-bold text-gray-900">
                Thank you, {confirmationModal.customerName}!
              </h3>

              <p className="text-sm text-gray-700 mt-3 leading-relaxed">
                You&apos;ll receive the book in <strong className="text-gray-900">7 days&apos; time</strong>, and you will get updates on shipment via <strong className="text-gray-900">email</strong> ({confirmationModal.customerEmail}).
              </p>

              <div className="mt-5 rounded-2xl border border-slate-200/80 bg-slate-50/90 p-3.5 text-left text-xs text-gray-600 space-y-1.5 font-mono">
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">Quantity:</span>
                  <span className="font-bold text-gray-900">{confirmationModal.qty}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">Amount Paid:</span>
                  <span className="font-bold text-gray-900">Rs. {confirmationModal.totalPaid}/-</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">Payment ID:</span>
                  <span className="font-bold text-gray-900 break-all">{confirmationModal.paymentId}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setConfirmationModal(null)}
                className="mt-6 w-full rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold py-3.5 px-6 text-sm uppercase tracking-wider shadow-md transition cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}