"use client";

import React from "react";

type TypographyVariant =
  | "page-title"
  | "section-title"
  | "card-title"
  | "body"
  | "body-small"
  | "label"
  | "metric-value"
  | "caption";

type TypographyElement =
  "h1" | "h2" | "h3" | "h4" | "p" | "span" | "div" | "label" | "dt" | "dd";

const variantStyles: Record<TypographyVariant, string> = {
  "page-title": "text-[32px] md:text-[38px] font-medium text-text-primary",
  "section-title": "text-[18px] md:text-[22px] font-medium text-text-primary",
  "card-title": "text-[15px] md:text-[17px] font-medium text-text-primary",
  body: "text-[14px] text-text-primary",
  "body-small": "text-[14px] text-text-secondary",
  label: "text-[12px] md:text-[13px] text-text-secondary",
  "metric-value": "text-[28px] md:text-[34px] font-medium text-text-primary",
  caption: "text-[12px] text-text-tertiary",
};

const elementMap: Record<TypographyVariant, TypographyElement> = {
  "page-title": "h1",
  "section-title": "h2",
  "card-title": "h3",
  body: "p",
  "body-small": "p",
  label: "label",
  "metric-value": "p",
  caption: "span",
};

interface TypographyProps {
  variant: TypographyVariant;
  as?: TypographyElement;
  children: React.ReactNode;
  className?: string;
  id?: string;
  htmlFor?: string;
  role?: React.AriaRole;
  "aria-live"?: "off" | "assertive" | "polite";
}

export function Typography({
  variant,
  as,
  children,
  className = "",
  id,
  htmlFor,
  role,
  "aria-live": ariaLive,
}: TypographyProps) {
  const Component = as ?? elementMap[variant];
  const styleClass = variantStyles[variant];

  return (
    <Component
      id={id}
      htmlFor={htmlFor}
      role={role}
      aria-live={ariaLive}
      className={`${styleClass} ${className}`.trim()}
    >
      {children}
    </Component>
  );
}
