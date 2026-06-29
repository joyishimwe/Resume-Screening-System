import './Logo.css'

export const LOGO_SRC = '/rss-logo.png'

/** RSS brand colors (from official logo) */
export const RSS_BRAND = {
  primary: '#000000',
  accent: '#e85d4c',
  light: '#ffffff',
}

/** "Resume Screening System" — Screening in brand accent. */
export function BrandFullName({ variant = 'light' }) {
  return (
    <span className={`rss-brand-full-name rss-brand-full-name--${variant}`}>
      Resume <span className="rss-brand-full-name-accent">Screening</span> System
    </span>
  )
}

/**
 * Official RSS logo image (includes RSS + Resume Screening System).
 */
export function LogoImage({
  height = 40,
  variant = 'default',
  className = '',
  alt = 'RSS — Resume Screening System',
  ...rest
}) {
  return (
    <img
      src={LOGO_SRC}
      alt={alt}
      className={[
        'rss-logo-img',
        variant !== 'default' && `rss-logo-img--${variant}`,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ height }}
      decoding="async"
      {...rest}
    />
  )
}

/** Icon-sized logo (sidebars, compact spots). */
export function LogoMark({ size = 32, className = '', ...rest }) {
  return (
    <LogoImage
      height={size}
      variant="mark"
      className={`rss-logo-mark ${className}`.trim()}
      {...rest}
    />
  )
}

/**
 * Full brand lockup — image only by default (text is in the artwork).
 */
export function BrandLogo({
  height = 44,
  name,
  tagline,
  subtitle,
  variant = 'default',
  className = '',
  showText = false,
}) {
  return (
    <div
      className={[
        'rss-brand',
        variant !== 'default' && `rss-brand--${variant}`,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <LogoImage height={height} variant={variant === 'default' ? 'lockup' : variant} />
      {showText && (name || tagline || subtitle) ? (
        <div className="rss-brand-text">
          {name ? <span className="rss-brand-name">{name}</span> : null}
          {tagline ? <span className="rss-brand-tagline">{tagline}</span> : null}
          {subtitle ? <span className="rss-brand-subtitle">{subtitle}</span> : null}
        </div>
      ) : null}
    </div>
  )
}

/** Top navigation brand (home / login / about). */
export function NavBrand({ onClick, className = '', iconOnly = false }) {
  return (
    <button
      type="button"
      className={`lp-nav-brand lp-nav-brand-btn rss-nav-brand ${iconOnly ? 'rss-nav-brand--icon-only' : ''} ${className}`.trim()}
      onClick={onClick}
      aria-label="RSS — Resume Screening System home"
    >
      {iconOnly ? (
        <span className="rss-nav-logo-icon" aria-hidden="true">
          <LogoImage height={44} variant="nav-icon" alt="" />
        </span>
      ) : (
        <BrandLockup variant="nav" />
      )}
    </button>
  )
}

/** Logo mark + full name (shared nav / footer lockup). */
function BrandLockup({ variant = 'nav' }) {
  const lockupClass = variant === 'footer' ? 'rss-footer-brand-lockup' : 'rss-nav-brand-lockup'
  return (
    <span className={`rss-brand-lockup ${lockupClass}`}>
      <span className="rss-nav-logo-icon" aria-hidden="true">
        <LogoImage height={44} variant="nav-icon" alt="" />
      </span>
      <span className="rss-nav-brand-words">
        <BrandFullName variant={variant === 'footer' ? 'dark' : 'light'} />
      </span>
    </span>
  )
}

/** Compact brand for footers and dark bars. */
export function FooterBrand({ className = '' }) {
  return (
    <div className={`lp-footer-brand rss-footer-brand ${className}`.trim()}>
      <BrandLockup variant="footer" />
    </div>
  )
}

/** Site footer — centered copyright. */
export function SiteFooter() {
  return (
    <footer className="lp-footer">
      <p className="lp-footer-copy">Resume Screening System · Musanze College · 2026</p>
    </footer>
  )
}

/** Sidebar header brand (admin / recruiter / candidate dashboards). */
export function SidebarBrand({ size = 40, subtitle, expanded = true }) {
  const iconSize = expanded ? size : Math.round(size * 0.85)
  return (
    <div className="sidebar-brand rss-sidebar-brand">
      <div className="rss-sidebar-brand-row">
        <span className="rss-nav-logo-icon rss-sidebar-logo-icon" aria-hidden="true">
          <LogoImage height={iconSize} variant="nav-icon" alt="" />
        </span>
        {expanded ? (
          <div className="rss-sidebar-brand-text">
            <BrandFullName variant="sidebar" />
            {subtitle ? <span className="rss-sidebar-role">{subtitle}</span> : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}

/** Logo + full name on auth / register pages. */
export function AuthBrand() {
  return (
    <div className="rss-auth-brand">
      <span className="rss-nav-logo-icon" aria-hidden="true">
        <LogoImage height={44} variant="nav-icon" alt="" />
      </span>
      <BrandFullName variant="light" />
    </div>
  )
}
