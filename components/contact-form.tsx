"use client";

import { ArrowUpRight, Mail } from "lucide-react";
import { FormEvent, useState } from "react";
import { SITE } from "@/lib/site";
import { submitContactMessage, type ContactMessage } from "@/lib/integrations/contact";

type FieldName = keyof ContactMessage;
type Errors = Partial<Record<FieldName, string>>;

const initialValues: ContactMessage = { name: "", email: "", category: "General question", message: "" };

function validate(values: ContactMessage): Errors {
  const errors: Errors = {};
  if (values.name.trim().length < 2) errors.name = "Enter your name using at least 2 characters.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = "Enter a valid email address, like name@example.com.";
  if (!values.category) errors.category = "Choose a subject category.";
  if (values.message.trim().length < 20) errors.message = "Add a little more detail (at least 20 characters).";
  if (values.message.length > 3000) errors.message = "Keep your message under 3,000 characters.";
  return errors;
}

export function ContactForm() {
  const [values, setValues] = useState<ContactMessage>(initialValues);
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<"idle" | "submitting" | "error" | "success">("idle");
  const [statusMessage, setStatusMessage] = useState("");

  function update(field: FieldName, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    if (status !== "idle") {
      setStatus("idle");
      setStatusMessage("");
    }
  }

  function validateField(field: FieldName) {
    const fieldErrors = validate(values);
    setErrors((current) => ({ ...current, [field]: fieldErrors[field] }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setStatus("error");
      setStatusMessage("Please correct the highlighted fields. Your message has not been sent.");
      const firstField = Object.keys(nextErrors)[0] as FieldName;
      document.getElementById(`contact-${firstField}`)?.focus();
      return;
    }
    setStatus("submitting");
    setStatusMessage("Checking the secure form connection…");
    const result = await submitContactMessage(values);
    if (result.ok) {
      setStatus("success");
      setStatusMessage("Your message was accepted. BEEVO will use the contact details you provided to respond.");
      setValues(initialValues);
      return;
    }
    setStatus("error");
    setStatusMessage(result.message);
  }

  const fieldError = (field: FieldName) =>
    errors[field] ? (
      <p className="field-error" id={`contact-${field}-error`}>
        {errors[field]}
      </p>
    ) : null;

  return (
    <form className="contact-form" onSubmit={handleSubmit} noValidate>
      <div className="form-grid">
        <div className="form-field">
          <label htmlFor="contact-name">Name <span aria-hidden="true">*</span></label>
          <input
            id="contact-name"
            name="name"
            type="text"
            autoComplete="name"
            value={values.name}
            onChange={(event) => update("name", event.target.value)}
            onBlur={() => validateField("name")}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "contact-name-error" : undefined}
            required
          />
          {fieldError("name")}
        </div>
        <div className="form-field">
          <label htmlFor="contact-email">Email <span aria-hidden="true">*</span></label>
          <input
            id="contact-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={values.email}
            onChange={(event) => update("email", event.target.value)}
            onBlur={() => validateField("email")}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "contact-email-error" : undefined}
            required
          />
          {fieldError("email")}
        </div>
      </div>
      <div className="form-field">
        <label htmlFor="contact-category">What can we help with? <span aria-hidden="true">*</span></label>
        <select
          id="contact-category"
          name="category"
          value={values.category}
          onChange={(event) => update("category", event.target.value)}
          onBlur={() => validateField("category")}
          aria-invalid={Boolean(errors.category)}
          aria-describedby={errors.category ? "contact-category-error" : undefined}
          required
        >
          <option>General question</option>
          <option>Account & signup</option>
          <option>Plans & payments</option>
          <option>Store & orders</option>
          <option>Privacy & legal</option>
        </select>
        {fieldError("category")}
      </div>
      <div className="form-field">
        <label htmlFor="contact-message">Message <span aria-hidden="true">*</span></label>
        <textarea
          id="contact-message"
          name="message"
          rows={7}
          maxLength={3000}
          value={values.message}
          onChange={(event) => update("message", event.target.value)}
          onBlur={() => validateField("message")}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? "contact-message-error" : "contact-message-hint"}
          required
        />
        <div className="field-hint-row">
          <p className="field-hint" id="contact-message-hint">Include the store URL if your question is about a store. Please do not send passwords or card details.</p>
          <span className="character-count">{values.message.length}/3000</span>
        </div>
        {fieldError("message")}
      </div>
      <div className="form-submit-row">
        <button type="submit" className="button button-primary" disabled={status === "submitting"}>
          {status === "submitting" ? "Checking…" : "Send message"} <ArrowUpRight size={17} aria-hidden="true" />
        </button>
        <p>Your message is only confirmed after a real server accepts it.</p>
      </div>
      {statusMessage ? (
        <div className={status === "success" ? "alert alert-success" : "alert alert-error"} role={status === "error" ? "alert" : "status"} aria-live="polite">
          <p>{statusMessage}</p>
          {status === "error" ? (
            <a href={`mailto:${SITE.supportEmail}?subject=${encodeURIComponent(`BEEVO: ${values.category}`)}`}>
              Email this message instead <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          ) : null}
        </div>
      ) : null}
      <div className="contact-form-alternative">
        <Mail size={18} aria-hidden="true" />
        <p>Prefer email? Write to <a href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>.</p>
      </div>
    </form>
  );
}
