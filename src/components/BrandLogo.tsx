import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  href?: string;
  dark?: boolean;
  showTagline?: boolean;
  className?: string;
}

export function BrandLogo({
  href = "/",
  dark = false,
  showTagline = true,
  className,
}: BrandLogoProps) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2.5 group", className)}
    >
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1D63EC] text-white shadow-xs transition-colors group-hover:bg-[#1552CC]">
        <GraduationCap className="h-5 w-5" />
      </div>
      <div className="flex flex-col leading-none">
        <span
          className={cn(
            "text-lg font-extrabold tracking-tight",
            dark ? "text-white" : "text-[#0A2558]"
          )}
        >
          Kelas<span className="text-[#1D63EC]">Materi</span>
        </span>
        {showTagline && (
          <span
            className={cn(
              "mt-0.5 text-[11px] font-medium",
              dark ? "text-blue-200" : "text-slate-500"
            )}
          >
            Platform Latihan & Tryout CAT
          </span>
        )}
      </div>
    </Link>
  );
}
