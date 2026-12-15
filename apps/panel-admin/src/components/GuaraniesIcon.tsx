interface GuaraniesIconProps {
  size?: number;
  color?: string;
}

export function GuaraniesIcon({ size = 18, color = 'currentColor' }: GuaraniesIconProps) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: size,
        height: size,
        fontSize: Math.max(11, Math.round(size * 0.68)),
        fontWeight: 800,
        fontFamily: "'Outfit', 'Inter', sans-serif",
        letterSpacing: '-0.03em',
        lineHeight: 1,
        color,
        flexShrink: 0,
      }}
    >
      Gs
    </span>
  );
}
