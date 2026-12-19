import { Link } from 'react-router-dom';
import { buttonClasses } from './buttonStyles';

export default function LinkButton({ to, variant, size, className, children, ...props }) {
  return (
    <Link to={to} className={buttonClasses({ variant, size, className })} {...props}>
      {children}
    </Link>
  );
}