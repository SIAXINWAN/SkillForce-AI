export default function Button({ variant = 'default', size, type = 'button', className = '', ...props }) {
  const cls = [
    'btn',
    variant === 'primary' && 'btn-primary',
    variant === 'danger' && 'btn-danger',
    size === 'sm' && 'btn-sm',
    className,
  ].filter(Boolean).join(' ');

  return <button type={type} className={cls} {...props} />;
}