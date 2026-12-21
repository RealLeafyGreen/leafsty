"use client";

import React from "react";

interface LeafTokenIconProps {
  className?: string;
  alt?: string;
}

export default function LeafTokenIcon({
  className = "w-4 h-4",
  alt = "Leafsty Token",
}: LeafTokenIconProps) {
  return (
    <img
      src="/leafstyToken.png"
      alt={alt}
      className={`${className} inline-block object-contain shrink-0 select-none`}
    />
  );
}
