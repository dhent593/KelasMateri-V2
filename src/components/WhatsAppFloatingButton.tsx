import { MessageCircle } from "lucide-react";
import { normalizeWhatsAppNumber } from "@/lib/utils";

interface WhatsAppFloatingButtonProps {
  phoneNumber?: string | null;
  message?: string;
}

export function WhatsAppFloatingButton({
  phoneNumber,
  message = "Halo Admin KelasMateri, saya ingin bertanya tentang paket soal.",
}: WhatsAppFloatingButtonProps) {
  const digits = normalizeWhatsAppNumber(phoneNumber || "6289632321244");
  const href = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Hubungi Admin via WhatsApp"
      className="fixed bottom-5 right-5 z-40 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#16A34A] text-white shadow-lg transition-all duration-200 hover:scale-105 active:scale-95 hover:bg-[#15803D]"
    >
      <MessageCircle className="h-6 w-6" />
    </a>
  );
}
