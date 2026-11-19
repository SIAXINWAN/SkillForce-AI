// eslint-disable-next-line react-refresh/only-export-components
export function checkPasswordStrength(password = '') {
  const pwd = String(password);
  const hasMinLength = pwd.length >= 8;
  const hasUppercase = /[A-Z]/.test(pwd);
  const hasLowercase = /[a-z]/.test(pwd);
  const hasNumber = /[0-9]/.test(pwd);
  const hasSpecial = /[!@#$%^&*(),.?":{}|<>_\-=+~`[\]\\/]/.test(pwd);
  const isStrong = hasMinLength && hasUppercase && hasLowercase && hasNumber && hasSpecial;

  return {
    hasMinLength,
    hasUppercase,
    hasLowercase,
    hasNumber,
    hasSpecial,
    isStrong,
  };
}

function RequirementItem({ ok, label }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        color: ok ? '#15803d' : '#64748b',
        fontWeight: ok ? 600 : 400,
        fontSize: '12px',
        transition: 'color 0.15s ease',
      }}
    >
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 14,
          height: 14,
          borderRadius: '50%',
          background: ok ? '#dcfce7' : '#e2e8f0',
          color: ok ? '#15803d' : '#94a3b8',
          fontSize: '10px',
          fontWeight: 700,
        }}
      >
        {ok ? '✓' : '•'}
      </span>
      <span>{label}</span>
    </div>
  );
}

export default function PasswordRequirements({ password = '', isFocused = false }) {
  if (!password) return null;

  const {
    hasMinLength,
    hasUppercase,
    hasLowercase,
    hasNumber,
    hasSpecial,
    isStrong,
  } = checkPasswordStrength(password);

  // If password is fully strong, show a compact, clean green check line
  if (isStrong) {
    return (
      <div
        style={{
          fontSize: '12px',
          color: '#15803d',
          marginTop: '-4px',
          marginBottom: '12px',
          display: 'flex',
          alignItems: 'center',
          gap: '5px',
          fontWeight: 600,
        }}
      >
        <span>✓</span>
        <span>Strong password</span>
      </div>
    );
  }

  // If not strong and NOT focused on password (user is typing other inputs), collapse/retract
  if (!isFocused) {
    return null;
  }

  // When focused and still fulfilling requirements: show the 5 items checklist
  return (
    <div
      style={{
        background: '#f8fafc',
        border: '1px solid #e2e8f0',
        borderRadius: '6px',
        padding: '10px 14px',
        marginTop: '-4px',
        marginBottom: '14px',
      }}
    >
      <div style={{ fontWeight: 600, color: '#475569', fontSize: '12px', marginBottom: '6px' }}>
        Password Security Requirements:
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 8px' }}>
        <RequirementItem ok={hasMinLength} label="8+ characters" />
        <RequirementItem ok={hasUppercase} label="Uppercase (A-Z)" />
        <RequirementItem ok={hasLowercase} label="Lowercase (a-z)" />
        <RequirementItem ok={hasNumber} label="Number (0-9)" />
        <RequirementItem ok={hasSpecial} label="Special character (!@#...)" />
      </div>
    </div>
  );
}
