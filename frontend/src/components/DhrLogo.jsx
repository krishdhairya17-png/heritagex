import logoSvg from "@/assets/dhr-logo.svg?raw";

/** DHR monogram. The SVG uses currentColor, so the colour follows the text colour of the wrapper. */
export const DHR_LOGO_SVG = logoSvg;

export default function DhrLogo({ className = "h-14 w-auto", color = "#0F2747", label = "Darjeeling Himalayan Railway" }) {
  return <span role="img" aria-label={label} className={`inline-block [&>svg]:h-full [&>svg]:w-auto ${className}`} style={{ color }} dangerouslySetInnerHTML={{ __html: logoSvg }} />;
}
