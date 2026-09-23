"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import axios from "axios";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Loader2, Send } from "lucide-react";

type ContactFormData = {
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
};

type FieldErrors = Partial<Record<keyof ContactFormData, string>>;

const EMPTY_FORM: ContactFormData = {
  name: "",
  email: "",
  phone: "",
  subject: "",
  message: "",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Optional field — but if given, it should look like a phone number:
// digits with the usual separators, 7–15 digits in total.
const PHONE_RE = /^\+?[\d\s()-]+$/;

function validateField(field: keyof ContactFormData, value: string): string | undefined {
  const v = value.trim();
  switch (field) {
    case "name":
      if (!v) return "Please enter your name.";
      if (v.length < 2) return "Name must be at least 2 characters.";
      return;
    case "email":
      if (!v) return "Please enter your email address.";
      if (!EMAIL_RE.test(v)) return "Please enter a valid email address.";
      return;
    case "phone": {
      if (!v) return;
      const digits = v.replace(/\D/g, "").length;
      if (!PHONE_RE.test(v) || digits < 7 || digits > 15)
        return "Please enter a valid phone number.";
      return;
    }
    case "subject":
      if (!v) return "Please add a subject.";
      return;
    case "message":
      if (!v) return "Please tell us about your pest concern.";
      if (v.length < 10) return "Message must be at least 10 characters.";
      return;
  }
}

function validateAll(data: ContactFormData): FieldErrors {
  const errors: FieldErrors = {};
  for (const field of Object.keys(data) as (keyof ContactFormData)[]) {
    const error = validateField(field, data[field]);
    if (error) errors[field] = error;
  }
  return errors;
}

export function ContactForm() {
  const router = useRouter();
  const [formData, setFormData] = useState<ContactFormData>(EMPTY_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});

  const mutation = useMutation({
    mutationFn: async (data: ContactFormData) => {
      const res = await axios.post("/api/contact", data);
      return res.data;
    },
    onSuccess: () => {
      setFormData(EMPTY_FORM);
      // A dedicated URL, so a completed enquiry shows up as a page view
      // (and can be used as a conversion goal) in analytics.
      router.push("/thank-you");
    },
  });

  const update = (field: keyof ContactFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Once a field has been flagged, re-check it as the user types so the
    // error clears as soon as it's fixed.
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: validateField(field, value) }));
    }
  };

  const blur = (field: keyof ContactFormData) => {
    setErrors((prev) => ({ ...prev, [field]: validateField(field, formData[field]) }));
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const found = validateAll(formData);
    setErrors(found);
    const firstInvalid = (Object.keys(found) as (keyof ContactFormData)[])[0];
    if (firstInvalid) {
      e.currentTarget.querySelector<HTMLElement>(`#${firstInvalid}`)?.focus();
      return;
    }
    mutation.mutate(formData);
  };

  const fieldProps = (field: keyof ContactFormData) => ({
    id: field,
    value: formData[field],
    onBlur: () => blur(field),
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": errors[field] ? `${field}-error` : undefined,
  });

  const fieldError = (field: keyof ContactFormData) =>
    errors[field] ? (
      <p id={`${field}-error`} className="mt-1.5 text-xs font-medium text-destructive">
        {errors[field]}
      </p>
    ) : null;

  const submitted = mutation.isSuccess;
  const sending = mutation.isPending;
  const errorMessage = mutation.isError
    ? (axios.isAxiosError(mutation.error) &&
        (mutation.error.response?.data as { error?: string } | undefined)?.error) ||
      "Failed to send message. Please try again."
    : null;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-charcoal">
            Full Name *
          </label>
          <Input
            {...fieldProps("name")}
            required
            placeholder="Your name"
            onChange={(e) => update("name", e.target.value)}
          />
          {fieldError("name")}
        </div>
        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-charcoal">
            Email *
          </label>
          <Input
            {...fieldProps("email")}
            type="email"
            required
            placeholder="your@email.com"
            onChange={(e) => update("email", e.target.value)}
          />
          {fieldError("email")}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="phone" className="mb-1.5 block text-sm font-medium text-charcoal">
            Phone
          </label>
          <Input
            {...fieldProps("phone")}
            type="tel"
            placeholder="+92 300 000 0000"
            onChange={(e) => update("phone", e.target.value)}
          />
          {fieldError("phone")}
        </div>
        <div>
          <label htmlFor="subject" className="mb-1.5 block text-sm font-medium text-charcoal">
            Subject *
          </label>
          <Input
            {...fieldProps("subject")}
            required
            placeholder="How can we help?"
            onChange={(e) => update("subject", e.target.value)}
          />
          {fieldError("subject")}
        </div>
      </div>
      <div>
        <label htmlFor="message" className="mb-1.5 block text-sm font-medium text-charcoal">
          Message *
        </label>
        <Textarea
          {...fieldProps("message")}
          required
          rows={5}
          placeholder="Tell us about your pest concern..."
          onChange={(e) => update("message", e.target.value)}
        />
        {fieldError("message")}
      </div>
      <Button
        type="submit"
        size="lg"
        disabled={sending}
        className="w-full bg-forest hover:bg-forest-dark text-white disabled:opacity-70"
      >
        {sending ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <Send className="mr-2 h-4 w-4" />
        )}
        {sending ? "Sending..." : submitted ? "Message Sent!" : "Send Message"}
      </Button>
      {errorMessage && (
        <p className="text-sm font-medium text-destructive" role="alert">
          {errorMessage}
        </p>
      )}
    </form>
  );
}
