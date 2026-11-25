import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import client from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { parseApiError } from '../../utils/apiError';
import { HOME } from '../../utils/roles';
import { Alert, Button, Card, Input, Select, Modal } from '../../components/ui';
import PasswordRequirements, { checkPasswordStrength } from '../../components/auth/PasswordRequirements';

const ROLE_OPTIONS = [
  { value: 'student', label: 'Student / TVET Trainee' },
  { value: 'company', label: 'Company' },
];

export default function RegisterPage() {
  const { verifyRegistrationOtp } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'company' ? 'company' : 'student';

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    password_confirmation: '',
    role: initialRole,
    company_name: '',
  });

  const [error, setError] = useState({ message: '', errors: {} });
  const [sendingOtp, setSendingOtp] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);

  // OTP Modal State
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const otpInputRef = useRef(null);

  // Countdown timer for resending OTP
  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  // Focus OTP input when modal opens
  useEffect(() => {
    if (showOtpModal && otpInputRef.current) {
      setTimeout(() => otpInputRef.current?.focus(), 150);
    }
  }, [showOtpModal]);

  const onChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    if (error.errors[e.target.name]) {
      setError((prev) => {
        const nextErrors = { ...prev.errors };
        delete nextErrors[e.target.name];
        return { ...prev, errors: nextErrors };
      });
    }
  };

  // Password Strength Indicators
  const pwd = form.password || '';
  const { isStrong: isPasswordStrong } = checkPasswordStrength(pwd);
  const passwordsMatch = !!pwd && !!form.password_confirmation && pwd === form.password_confirmation;

  // First step: Validate and send OTP
  const onInitiateRegister = async (e) => {
    e.preventDefault();
    setError({ message: '', errors: {} });

    // Client-side validations
    const clientErrors = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      clientErrors.name = ['Please enter your full name (at least 2 characters).'];
    }
    if (form.role === 'company' && (!form.company_name.trim() || form.company_name.trim().length < 2)) {
      clientErrors.company_name = ['Company name is required for company accounts.'];
    }
    if (!form.email.trim() || !/\S+@\S+\.\S+/.test(form.email.trim())) {
      clientErrors.email = ['Please provide a valid email address.'];
    }
    if (!isPasswordStrong) {
      clientErrors.password = ['Password does not meet the security requirements.'];
    }
    if (form.password !== form.password_confirmation) {
      clientErrors.password_confirmation = ['The password confirmation does not match.'];
    }

    if (Object.keys(clientErrors).length > 0) {
      setError({
        message: 'Please resolve the highlighted validation errors before proceeding.',
        errors: clientErrors,
      });
      return;
    }

    setSendingOtp(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        password_confirmation: form.password_confirmation,
        role: form.role,
      };
      if (form.role === 'company') {
        payload.company_name = form.company_name.trim();
      }

      await client.post('/auth/register/send-otp', payload);
      setShowOtpModal(true);
      setCountdown(60);
      setOtp('');
      setOtpError('');
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setSendingOtp(false);
    }
  };

  // Resend OTP
  const onResendOtp = async () => {
    if (countdown > 0 || sendingOtp) return;
    setSendingOtp(true);
    setOtpError('');
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        password_confirmation: form.password_confirmation,
        role: form.role,
      };
      if (form.role === 'company') {
        payload.company_name = form.company_name.trim();
      }

      await client.post('/auth/register/send-otp', payload);
      setCountdown(60);
    } catch (err) {
      const parsed = parseApiError(err);
      setOtpError(parsed.message || 'Failed to resend verification code.');
    } finally {
      setSendingOtp(false);
    }
  };

  // Submit OTP to complete registration
  const onVerifyOtpSubmit = async (e) => {
    e.preventDefault();
    if (!otp || otp.trim().length !== 6) {
      setOtpError('Please enter the complete 6-digit verification code.');
      return;
    }

    setVerifyingOtp(true);
    setOtpError('');
    try {
      const payload = {
        otp: otp.trim(),
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        password_confirmation: form.password_confirmation,
        role: form.role,
      };
      if (form.role === 'company') {
        payload.company_name = form.company_name.trim();
      }

      const user = await verifyRegistrationOtp(payload);
      setShowOtpModal(false);
      navigate(HOME[user.role], { replace: true });
    } catch (err) {
      const parsed = parseApiError(err);
      setOtpError(parsed.message || 'Verification failed. Please check the code.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const fieldError = (name) => error.errors[name]?.[0];

  return (
    <div className="auth-split-shell">
      {/* Left Brand Showcase Panel */}
      <div className="auth-split-brand">
        <div>
          <Link to="/" style={{ display: 'inline-block' }}>
            <img src="/talentry-white-logo.png" alt="Talentry" style={{ height: 38, width: 'auto' }} />
          </Link>
          <h1 style={{ fontSize: '34px', fontWeight: 800, lineHeight: 1.2, marginTop: 32, marginBottom: 12, color: '#ffffff' }}>
            Start Your Journey <br />
            with Talentry.
          </h1>
          <p style={{ fontSize: '15.5px', color: '#cbd5e1', lineHeight: 1.6, maxWidth: 440, margin: 0 }}>
            Whether you&apos;re a TVET trainee proving your skills or an employer hiring job-ready technicians, set up your account in seconds.
          </p>
        </div>

        <div className="auth-split-visual">
          <img src="/images/student-internship.jpg" alt="TVET Trainee at Workshop" />
        </div>

        <ul className="auth-split-highlights">
          <li><span style={{ color: '#4ade80', fontWeight: 800 }}>✓</span><span>Zero-training AI video assessments for companies</span></li>
          <li><span style={{ color: '#4ade80', fontWeight: 800 }}>✓</span><span>Direct matching to real technical internships</span></li>
          <li><span style={{ color: '#4ade80', fontWeight: 800 }}>✓</span><span>GPS/QR attendance, 5-star reviews &amp; verified badges</span></li>
        </ul>
      </div>

      {/* Right Form Panel */}
      <div className="auth-split-form-area">
        <div className="auth-split-form-box" style={{ maxWidth: 520 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <Link to="/" className="auth-back-home" style={{ marginBottom: 0 }}>
              ← Back to Talentry Home
            </Link>
          </div>

          <div style={{ textAlign: 'center', marginBottom: 14 }}>
            <img
              src="/talentry-logo-full.jpg"
              alt="Talentry Logo"
              style={{ width: 230, maxWidth: '100%', height: 'auto', display: 'inline-block', mixBlendMode: 'multiply' }}
            />
          </div>

          <Card title="Create your Talentry Account">
          <Alert>{error.message}</Alert>

          <form onSubmit={onInitiateRegister} noValidate>
            <Select
              label="I am registering as"
              name="role"
              required
              value={form.role}
              onChange={onChange}
              options={ROLE_OPTIONS}
              error={fieldError('role')}
            />

            <Input
              label="Full name"
              name="name"
              required
              placeholder="e.g. Alex Tan"
              value={form.name}
              onChange={onChange}
              error={fieldError('name')}
            />

            {form.role === 'company' && (
              <Input
                label="Company name"
                name="company_name"
                required
                placeholder="e.g. Precision Engineering Sdn Bhd"
                value={form.company_name}
                onChange={onChange}
                error={fieldError('company_name')}
              />
            )}

            <Input
              label="Email address"
              name="email"
              type="email"
              required
              placeholder="name@example.com"
              value={form.email}
              onChange={onChange}
              error={fieldError('email')}
            />

            <Input
              label="Password"
              name="password"
              type="password"
              required
              placeholder="Create a strong password"
              value={form.password}
              onChange={onChange}
              onFocus={() => setPasswordFocused(true)}
              onBlur={() => setPasswordFocused(false)}
              error={fieldError('password')}
            />

            {/* Interactive Password Requirements Checklist (expands on focus, retracts on blur/completion) */}
            <PasswordRequirements password={form.password} isFocused={passwordFocused} />

            <Input
              label="Confirm Password"
              name="password_confirmation"
              type="password"
              required
              placeholder="Repeat your password"
              value={form.password_confirmation}
              onChange={onChange}
              error={fieldError('password_confirmation')}
            />

            {/* Password Match Confirmation Status */}
            {form.password_confirmation && (
              <div
                style={{
                  fontSize: '12px',
                  marginTop: '-6px',
                  marginBottom: '14px',
                  color: passwordsMatch ? '#15803d' : '#b91c1c',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontWeight: 500,
                }}
              >
                <span>{passwordsMatch ? '✓' : '✕'}</span>
                <span>{passwordsMatch ? 'Passwords match' : 'Passwords do not match'}</span>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              disabled={sendingOtp}
              style={{ width: '100%', marginTop: 8 }}
            >
              {sendingOtp ? 'Sending Verification Code...' : 'Verify Email & Register'}
            </Button>
          </form>

          <p className="text-muted" style={{ marginTop: 18, textAlign: 'center', marginBottom: 0 }}>
            Already have an account? <Link to="/login" style={{ color: '#2563eb', fontWeight: 600 }}>Sign in</Link>
          </p>
        </Card>
      </div>
      </div>

      {/* OTP Verification Modal */}
      {showOtpModal && (
        <Modal
          title="Verify Your Email Address"
          onClose={() => setShowOtpModal(false)}
          size="md"
          actions={
            <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
              <Button onClick={() => setShowOtpModal(false)} disabled={verifyingOtp}>
                Back to Edit
              </Button>
              <Button
                variant="primary"
                onClick={onVerifyOtpSubmit}
                disabled={verifyingOtp || otp.trim().length !== 6}
              >
                {verifyingOtp ? 'Verifying...' : 'Confirm & Register'}
              </Button>
            </div>
          }
        >
          <div style={{ padding: '4px 0' }}>
            <p style={{ margin: '0 0 16px', fontSize: '14px', color: '#475569' }}>
              We have sent a 6-digit verification code to <strong>{form.email}</strong>. Please enter the code below to complete your registration.
            </p>

            {otpError && (
              <Alert variant="error" style={{ marginBottom: 14 }}>
                {otpError}
              </Alert>
            )}

            <form onSubmit={onVerifyOtpSubmit}>
              <div style={{ margin: '16px 0 20px', textAlign: 'center' }}>
                <Input
                  ref={otpInputRef}
                  id="registration-otp"
                  name="otp"
                  placeholder="------"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setOtp(val);
                    if (otpError) setOtpError('');
                  }}
                  style={{
                    fontSize: '28px',
                    letterSpacing: '10px',
                    textAlign: 'center',
                    fontWeight: '700',
                    fontFamily: 'monospace',
                    height: '52px',
                    backgroundColor: '#f8fafc',
                  }}
                  autoFocus
                />
                <span style={{ fontSize: '12px', color: '#64748b', display: 'block', marginTop: 4 }}>
                  Code valid for 10 minutes
                </span>
              </div>
            </form>

            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 12 }}>
              <span style={{ fontSize: '13px', color: '#64748b' }}>
                Didn&apos;t receive the code?
              </span>
              <button
                type="button"
                onClick={onResendOtp}
                disabled={countdown > 0 || sendingOtp}
                style={{
                  background: 'none',
                  border: 'none',
                  color: countdown > 0 ? '#94a3b8' : '#2563eb',
                  fontWeight: 600,
                  fontSize: '13px',
                  cursor: countdown > 0 ? 'not-allowed' : 'pointer',
                  padding: 0,
                  textDecoration: countdown > 0 ? 'none' : 'underline',
                }}
              >
                {countdown > 0 ? `Resend Code (${countdown}s)` : 'Resend Code'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
