import React from "react";

type ButtonVariant = "primary" | "secondary" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: React.ReactNode;
  fullWidth?: boolean;
}

const variantStyles: Record<ButtonVariant, React.CSSProperties> = {
  primary: {
    background: "linear-gradient(135deg, #2EC4A5, #72D6BE)",
    color: "white",
    border: "none",
    boxShadow: "0 4px 14px rgba(46, 196, 165, 0.3)",
  },
  secondary: {
    background: "white",
    color: "#1B2D4B",
    border: "1.5px solid rgba(27, 45, 75, 0.12)",
    boxShadow: "0 2px 8px rgba(27, 45, 75, 0.06)",
  },
  ghost: {
    background: "transparent",
    color: "#2EC4A5",
    border: "none",
    boxShadow: "none",
  },
};

const sizeStyles: Record<ButtonSize, React.CSSProperties> = {
  sm: { padding: "8px 16px", fontSize: "13px", borderRadius: "10px" },
  md: { padding: "12px 24px", fontSize: "15px", borderRadius: "12px" },
  lg: { padding: "16px 32px", fontSize: "17px", borderRadius: "14px" },
};

export function Button({
  variant = "primary",
  size = "md",
  children,
  fullWidth = false,
  style,
  ...props
}: ButtonProps) {
  return (
    <button
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "8px",
        fontFamily: "var(--font-nunito), 'Nunito', sans-serif",
        fontWeight: 700,
        cursor: "pointer",
        transition: "transform 0.2s ease, box-shadow 0.2s ease, opacity 0.2s ease",
        width: fullWidth ? "100%" : "auto",
        ...variantStyles[variant],
        ...sizeStyles[size],
        ...style,
      }}
      onMouseEnter={(e) => {
        if (variant === "primary") {
          (e.currentTarget as HTMLElement).style.boxShadow = "0 8px 24px rgba(46,196,165,0.4)";
        }
        (e.currentTarget as HTMLElement).style.transform = "translateY(-1px)";
      }}
      onMouseLeave={(e) => {
        if (variant === "primary") {
          (e.currentTarget as HTMLElement).style.boxShadow = "0 4px 14px rgba(46,196,165,0.3)";
        }
        (e.currentTarget as HTMLElement).style.transform = "translateY(0)";
      }}
      {...props}
    >
      {children}
    </button>
  );
}
