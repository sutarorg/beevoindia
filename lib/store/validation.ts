import type { CheckoutCustomer } from "./contracts";

export type CheckoutField = keyof CheckoutCustomer;
export type CheckoutErrors = Partial<Record<CheckoutField, string>>;

export const EMPTY_CHECKOUT: CheckoutCustomer = {
  fullName: "",
  phone: "",
  email: "",
  addressLine1: "",
  addressLine2: "",
  locality: "",
  city: "",
  state: "",
  pincode: "",
  note: "",
};

const REQUIRED_FIELDS: CheckoutField[] = [
  "fullName",
  "phone",
  "addressLine1",
  "locality",
  "city",
  "state",
  "pincode",
];

function clean(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export function normaliseCheckout(values: CheckoutCustomer): CheckoutCustomer {
  return {
    fullName: clean(values.fullName),
    phone: clean(values.phone).replace(/[\s-]/g, ""),
    email: clean(values.email).toLowerCase(),
    addressLine1: clean(values.addressLine1),
    addressLine2: clean(values.addressLine2),
    locality: clean(values.locality),
    city: clean(values.city),
    state: clean(values.state),
    pincode: clean(values.pincode).replace(/\s/g, ""),
    note: values.note.trim(),
  };
}

export function validateCheckout(values: CheckoutCustomer): CheckoutErrors {
  const data = normaliseCheckout(values);
  const errors: CheckoutErrors = {};
  if (data.fullName.length < 2 || data.fullName.length > 80) {
    errors.fullName = "Enter your full name (2–80 characters).";
  }
  const phone = data.phone.startsWith("+91") ? data.phone.slice(3) : data.phone;
  if (!/^[6-9]\d{9}$/.test(phone)) {
    errors.phone = "Enter a 10-digit Indian mobile number.";
  }
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    errors.email = "Enter a valid email address, or leave this field blank.";
  }
  if (data.addressLine1.length < 3 || data.addressLine1.length > 160) {
    errors.addressLine1 = "Enter your house number and street (3–160 characters).";
  }
  if (data.addressLine2.length > 160) {
    errors.addressLine2 = "Keep address line 2 to 160 characters or fewer.";
  }
  if (data.locality.length < 2 || data.locality.length > 100) {
    errors.locality = "Enter your area or locality.";
  }
  if (data.city.length < 2 || data.city.length > 80) {
    errors.city = "Enter your city.";
  }
  if (data.state.length < 2 || data.state.length > 80) {
    errors.state = "Enter your state.";
  }
  if (!/^[1-9]\d{5}$/.test(data.pincode)) {
    errors.pincode = "Enter a 6-digit Indian PIN code.";
  }
  if (data.note.length > 500) {
    errors.note = "Keep the order note to 500 characters or fewer.";
  }
  return errors;
}

export function checkoutFieldError(values: CheckoutCustomer, field: CheckoutField): string | undefined {
  if (!REQUIRED_FIELDS.includes(field) && field !== "email" && field !== "note") return undefined;
  return validateCheckout(values)[field];
}

export function firstCheckoutError(errors: CheckoutErrors): CheckoutField | undefined {
  return REQUIRED_FIELDS.concat(["email", "note"]).find((field) => errors[field as CheckoutField]);
}
