/**
 * Official LEO AI logo component.
 * Automatically switches between dark-background (white "Leo") and
 * light-background (black "Leo") artwork using CSS theme rules.
 */
export default function LeoLogo({ variant = 'full', className = '' }) {
  if (variant === 'icon') {
    return (
      <img
        src="/leo-icon.png"
        alt="LEO AI"
        className={`leo-logo-icon ${className}`.trim()}
      />
    );
  }

  return (
    <span className={`leo-logo-wrap ${className}`.trim()}>
      <img
        src="/leo-logo.png"
        alt="LEO AI"
        className="leo-logo-img leo-logo-dark"
      />
      <img
        src="/leo-logo-light.png"
        alt="LEO AI"
        className="leo-logo-img leo-logo-light"
      />
    </span>
  );
}
