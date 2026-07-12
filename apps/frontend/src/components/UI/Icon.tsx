"use client";

import Image from "next/image";

// Renders one of the custom AI_vBrain PNG icons from /public/icons.
// Many icons ship as `<name>_click` (active/lime) and `<name>_unclick` (idle)
// variants; pass `active` to pick the click state. Single-state icons (zoomin,
// expand, filter, search, ...) just use their base name.
export interface IconProps {
  name: string;
  active?: boolean;
  size?: number;
  alt?: string;
  className?: string;
  /** For icons that have _click/_unclick variants. */
  stateful?: boolean;
}

export default function Icon({
  name,
  active = false,
  size = 20,
  alt,
  className,
  stateful = false,
}: IconProps) {
  const file = stateful ? `${name}_${active ? "click" : "unclick"}` : name;
  return (
    <Image
      src={`/icons/${file}.png`}
      width={size}
      height={size}
      alt={alt ?? name}
      className={className}
      style={{ objectFit: "contain" }}
      unoptimized
    />
  );
}
