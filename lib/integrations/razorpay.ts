import type { IntegrationResult } from "@/lib/auth/contracts";

export type RazorpayCheckoutOptions = {
  key: string;
  amount: number;
  currency: "INR";
  order_id: string;
  name: string;
  description: string;
};

export type RazorpayCheckoutHandlers = {
  onSuccess: (response: {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
  }) => void;
  onDismiss: () => void;
  onFailure: (response: unknown) => void;
};

type RazorpayInstance = {
  open: () => void;
  on: (event: "payment.failed", callback: (response: unknown) => void) => void;
};

declare global {
  interface Window {
    // Prompt 6 loads the official Checkout script; no key or secret is stored here.
    Razorpay?: new (options: RazorpayCheckoutOptions & {
      handler: RazorpayCheckoutHandlers["onSuccess"];
      modal: { ondismiss: () => void };
      theme?: { color: string };
    }) => RazorpayInstance;
  }
}

/** Open Checkout only when Prompt 6 has supplied a server order and the official script. */
export function openRazorpayCheckout(
  options: RazorpayCheckoutOptions,
  handlers: RazorpayCheckoutHandlers,
): IntegrationResult<null> {
  if (typeof window === "undefined" || !window.Razorpay) {
    return {
      ok: false,
      code: "service_unavailable",
      message: "Razorpay Checkout is not available yet. No payment was confirmed; your draft and plan are preserved.",
    };
  }
  try {
    const checkout = new window.Razorpay({
      ...options,
      handler: handlers.onSuccess,
      modal: { ondismiss: handlers.onDismiss },
      theme: { color: "#052e21" },
    });
    checkout.on("payment.failed", handlers.onFailure);
    checkout.open();
    return { ok: true, data: null };
  } catch {
    return {
      ok: false,
      code: "service_unavailable",
      message: "Checkout could not be opened. Your draft and plan are preserved; check payment status before retrying.",
    };
  }
}
