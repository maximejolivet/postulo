import { forwardRef } from 'react';
import { Link, type LinkProps } from 'react-router-dom';

/** Lien de routage pour le Button d'Astryx : Astryx transmet `href`, React Router attend `to`. */
export const RouterLink = forwardRef<HTMLAnchorElement, Omit<LinkProps, 'to'> & { href: string }>(function RouterLink({ href, ...props }, ref) {
  return <Link ref={ref} to={href} {...props} />;
});
