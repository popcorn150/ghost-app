"use client";

import { useState, type FormEvent } from "react";
import { FaTimes } from "react-icons/fa";
import { toast } from "sonner";

type ContactUsButtonProps = {
  className?: string;
};

export function ContactUsButton({ className }: ContactUsButtonProps) {
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [contactFullName, setContactFullName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [isContactSubmitting, setIsContactSubmitting] = useState(false);

  const handleContactSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
    if (!baseUrl) {
      toast.error("Contact form is temporarily unavailable.");
      return;
    }

    try {
      setIsContactSubmitting(true);
      const response = await fetch(`${baseUrl}/contact`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullName: contactFullName.trim(),
          email: contactEmail.trim(),
          message: contactMessage.trim(),
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to send contact message.");
      }

      toast.success("Message sent. We will get back to you shortly.");
      setIsContactOpen(false);
      setContactFullName("");
      setContactEmail("");
      setContactMessage("");
    } catch {
      toast.error("Unable to send message right now. Please try again.");
    } finally {
      setIsContactSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsContactOpen(true)}
        className={
          className ??
          "mt-2 inline-flex rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:brightness-110"
        }
      >
        Contact Us
      </button>
      {isContactOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4"
          onClick={() => setIsContactOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-white/10 bg-background p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">Contact Us</h2>
              <button
                type="button"
                onClick={() => setIsContactOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-foreground hover:bg-white/10"
                aria-label="Close contact form"
              >
                <FaTimes />
              </button>
            </div>

            <form className="space-y-3" onSubmit={handleContactSubmit}>
              <input
                type="text"
                required
                placeholder="Full name"
                value={contactFullName}
                onChange={(event) => setContactFullName(event.target.value)}
                className="w-full rounded-xl border border-white/15 bg-background/55 px-3 py-2 text-sm text-foreground outline-none focus:border-cyan-300/50"
              />
              <input
                type="email"
                required
                placeholder="Email"
                value={contactEmail}
                onChange={(event) => setContactEmail(event.target.value)}
                className="w-full rounded-xl border border-white/15 bg-background/55 px-3 py-2 text-sm text-foreground outline-none focus:border-cyan-300/50"
              />
              <textarea
                required
                rows={5}
                placeholder="Message"
                value={contactMessage}
                onChange={(event) => setContactMessage(event.target.value)}
                className="w-full rounded-xl border border-white/15 bg-background/55 px-3 py-2 text-sm text-foreground outline-none focus:border-cyan-300/50"
              />
              <button
                type="submit"
                disabled={isContactSubmitting}
                className="inline-flex w-full items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110"
              >
                {isContactSubmitting ? "Sending..." : "Send Message"}
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
