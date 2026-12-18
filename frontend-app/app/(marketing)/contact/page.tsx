import type { Metadata } from "next";
import ContactForm from "../../components/marketing/ContactForm";

export const metadata: Metadata = {
  title: "Contact",
  description: "Get in touch with the Aivora AI team.",
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-bold sm:text-4xl">Contact us</h1>
      <p className="mt-3 text-secondary">
        Questions, feedback, or need help with your account? Send us a message below, or email us directly at{" "}
        <span className="font-medium text-foreground">[SUPPORT_EMAIL]</span>.
      </p>

      <div className="mt-8">
        <ContactForm />
      </div>
    </div>
  );
}
