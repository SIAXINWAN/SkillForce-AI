import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import './LandingPage.css';

function CountUp({ end, suffix = '', duration = 1200 }) {
  const [value, setValue] = useState(0);
  const [started, setStarted] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!started) return undefined;
    if (end === 0) {
      setValue(0);
      return undefined;
    }

    let frameId;
    const startTime = performance.now();

    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(eased * end));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [started, end, duration]);

  return (
    <span ref={ref}>
      {value}
      {suffix}
    </span>
  );
}

const SKILLCAM_SCENARIOS = [
  {
    id: 'soldering',
    label: 'PCB Soldering SOP',
    image: '/images/skillcam-soldering.jpg',
    taskTitle: 'TASK: Precision PCB Soldering & ESD Safety SOP',
    liveDetection: '✓ ESD Wrist Strap + 45° Grip (96%)',
    score: '94.2%',
    rating: 'Excellent',
    steps: [
      { time: '00:03', text: 'Secures ESD wrist strap onto left wrist before touching PCB.' },
      { time: '00:09', text: 'Holds soldering iron steadily at 45° grip angle without tremor.' },
      { time: '00:16', text: 'Withdraws solder wire smoothly before lifting iron tip. Passed ✓' },
    ],
  },
  {
    id: 'electrical',
    label: '3-Phase Relay Testing',
    image: '/images/tvet-electrical.jpg',
    taskTitle: 'TASK: 3-Phase Relay Panel & Multimeter Safety Check',
    liveDetection: '✓ Safety Goggles + Insulated Gloves (98%)',
    score: '96.5%',
    rating: 'Excellent',
    steps: [
      { time: '00:02', text: 'Wears clear safety goggles and insulated rubber work gloves.' },
      { time: '00:07', text: 'Sets multimeter selector cleanly before contacting terminals.' },
      { time: '00:14', text: 'Maintains steady probe alignment across L1-L2-L3 terminals. Passed ✓' },
    ],
  },
];

const ROLE_CONTENT = {
  student: {
    badge: 'For TVET Students & Apprentices',
    title: 'Prove Real Hands-On Talent Without Relying on Paper',
    image: '/images/student-internship.jpg',
    imageAlt: 'TVET intern checking in at workshop',
    bullets: [
      { bold: '15s Camera Demos:', text: 'Show real tool mastery from your phone or laptop.' },
      { bold: 'Instant AI Feedback:', text: 'Actionable safety & posture tips on every attempt.' },
      { bold: 'All-in-One Logbook:', text: 'GPS/QR clock-in, 5-star reviews & tracked claims.' },
      { bold: 'Digital Skill Passport:', text: 'Share tamper-proof credentials with employers.' },
    ],
    ctaLabel: 'Register as Student',
    ctaTo: '/register?role=student',
  },
  company: {
    badge: 'For Employers & Mentors',
    title: 'Hire Job-Ready Technicians with Zero AI Training',
    image: '/images/company-dashboard.jpg',
    imageAlt: 'Engineering supervisor reviewing candidate video on laptop',
    bullets: [
      { bold: 'Zero Model Training:', text: 'Type SOP rules in plain English — AI grades videos.' },
      { bold: 'Timestamped Evidence:', text: 'Watch full demos with step-by-step AI logs.' },
      { bold: 'Unified Supervision:', text: 'Approve daily tasks, attendance & claims in one place.' },
      { bold: 'Verified Talent Pool:', text: 'Shortlist candidates with proven workshop scores.' },
    ],
    ctaLabel: 'Register as Company',
    ctaTo: '/register?role=company',
  },
};

export default function LandingPage() {
  const [activeRole, setActiveRole] = useState('student');
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [activeStepIdx, setActiveStepIdx] = useState(0);

  // Auto-advance active step every 1.25s, auto-switch camera scenario every 3.75s
  useEffect(() => {
    const stepTimer = setInterval(() => {
      setActiveStepIdx((prev) => {
        if (prev >= 2) {
          setScenarioIdx((s) => (s + 1) % SKILLCAM_SCENARIOS.length);
          return 0;
        }
        return prev + 1;
      });
    }, 1250);

    return () => clearInterval(stepTimer);
  }, []);

  const currentScenario = SKILLCAM_SCENARIOS[scenarioIdx];
  const roleData = ROLE_CONTENT[activeRole];

  return (
    <div className="landing-page">
      {/* Sticky Navbar (Single Brand Logo Location) */}
      <header className="landing-nav">
        <div className="landing-container landing-nav-inner">
          <Link to="/" className="landing-brand">
            <img src="/talentry-icon.png" alt="Talentry" className="brand-icon" />
            <img src="/talentry-wordmark.png" alt="Talentry" className="brand-wordmark" />
          </Link>

          <nav className="landing-nav-links">
            <a href="#why-talentry">Why Talentry</a>
            <a href="#how-it-works">How It Works</a>
            <a href="#features">Features</a>
            <a href="#roles">For Students &amp; Companies</a>
          </nav>

          <div className="landing-nav-actions">
            <Link to="/login" className="landing-btn-ghost">
              Sign In
            </Link>
            <Link to="/register" className="landing-btn-primary">
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* 1. Hero Banner (No Duplicate Logo) */}
      <section className="landing-hero">
        <div className="landing-container landing-hero-grid">
          <div>
            <div className="landing-pill" style={{ display: 'flex', width: 'fit-content' }}>
              <span>✨</span> AI-Powered TVET Skill Verification &amp; Internship Platform
            </div>

            <h1 className="landing-hero-title">
              Show Your Skills. <br />
              <span>Land the Role.</span>
            </h1>

            <p className="landing-hero-subtitle">
              Verify real hands-on skills through <strong>SkillCam AI</strong> continuous camera analysis,
              match with technical employers, and manage the entire internship lifecycle in one workspace.
            </p>

            <div className="landing-hero-ctas">
              <Link to="/register?role=student" className="landing-btn-primary">
                🎓 I&apos;m a Student — Find Internships
              </Link>
              <Link to="/register?role=company" className="landing-btn-secondary">
                🏢 I&apos;m an Employer — Hire Talent
              </Link>
            </div>

            <div className="landing-hero-meta">
              <span>✓ Zero-Training Video AI</span>
              <span>✓ Live Camera SOP Audit</span>
              <span>✓ Verified Skill Passport</span>
            </div>
          </div>

          {/* Interactive Auto-Cycling SkillCam Live Camera Card */}
          <div>
            <div className="skillcam-demo-card">
              <div className="skillcam-demo-header">
                <span>📷 SKILLCAM AI · LIVE CAMERA AUDIT</span>
                <span className="skillcam-demo-live">
                  <span className="skillcam-demo-dot" /> REC · GEMINI VLM
                </span>
              </div>

              <div className="skillcam-camera-stage">
                <img src={currentScenario.image} alt={currentScenario.label} />
                <div className="skillcam-reticle" />
                <div className="skillcam-scan-line" />
                <div className="skillcam-hud-overlay">
                  <div className="skillcam-hud-top">
                    <span className="skillcam-rec-pill">
                      <span className="skillcam-demo-dot" />
                      {currentScenario.steps[activeStepIdx]?.time || '00:03'}
                    </span>
                    <span className="skillcam-detect-pill">
                      {currentScenario.liveDetection}
                    </span>
                  </div>
                  <div
                    style={{
                      background: 'rgba(15, 23, 42, 0.78)',
                      backdropFilter: 'blur(4px)',
                      padding: '6px 10px',
                      borderRadius: 6,
                      fontSize: '11.5px',
                      color: '#93c5fd',
                      fontWeight: 700,
                      border: '1px solid rgba(56, 189, 248, 0.3)',
                    }}
                  >
                    {currentScenario.taskTitle}
                  </div>
                </div>
              </div>

              <div className="skillcam-demo-log">
                {currentScenario.steps.map((step, idx) => (
                  <div
                    key={step.time}
                    className={`skillcam-demo-step ${activeStepIdx === idx ? 'active' : ''}`}
                  >
                    <span className="skillcam-demo-time">{step.time}</span>
                    <span>{step.text}</span>
                  </div>
                ))}
              </div>

              <div className="skillcam-demo-scorebar">
                <div>
                  <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase' }}>
                    AI Quality Score
                  </div>
                  <div style={{ fontSize: '20px', fontWeight: 800, color: '#ffffff' }}>
                    {currentScenario.score}{' '}
                    <span style={{ fontSize: '13px', color: '#4ade80', fontWeight: 700 }}>
                      · {currentScenario.rating}
                    </span>
                  </div>
                </div>
                <span
                  style={{
                    background: '#16a34a',
                    color: '#ffffff',
                    fontSize: '12px',
                    fontWeight: 700,
                    padding: '6px 12px',
                    borderRadius: '999px',
                  }}
                >
                  PASSED ✓
                </span>
              </div>
            </div>

            <div className="skillcam-scenario-switcher">
              {SKILLCAM_SCENARIOS.map((sc, idx) => (
                <button
                  key={sc.id}
                  type="button"
                  className={`skillcam-scenario-btn ${scenarioIdx === idx ? 'active' : ''}`}
                  onClick={() => {
                    setScenarioIdx(idx);
                    setActiveStepIdx(0);
                  }}
                >
                  {sc.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Scroll-Triggered Count-Up Metrics Strip */}
      <section className="landing-stats-strip">
        <div className="landing-container landing-stats-grid">
          <div className="landing-stat-item">
            <div className="landing-stat-num">
              <CountUp end={15} suffix="s" />
            </div>
            <div className="landing-stat-label">Video Skill Proof</div>
            <div className="landing-stat-sub">Real camera execution over paper CVs</div>
          </div>
          <div className="landing-stat-item">
            <div className="landing-stat-num">
              <CountUp end={3} suffix=" Steps" />
            </div>
            <div className="landing-stat-label">Zero-Training Setup</div>
            <div className="landing-stat-sub">Type SOPs, publish, and auto-grade</div>
          </div>
          <div className="landing-stat-item">
            <div className="landing-stat-num">
              <CountUp end={5} suffix="★" />
            </div>
            <div className="landing-stat-label">Mentor Task Reviews</div>
            <div className="landing-stat-sub">Daily progress &amp; proof-file audit</div>
          </div>
          <div className="landing-stat-item">
            <div className="landing-stat-num">
              <CountUp end={100} suffix="%" />
            </div>
            <div className="landing-stat-label">Verifiable Badges</div>
            <div className="landing-stat-sub">Unique verification hash per credential</div>
          </div>
        </div>
      </section>

      {/* 2. Why Talentry (Clean Comparison — No Duplicate Photos) */}
      <section id="why-talentry" className="landing-section">
        <div className="landing-container">
          <div className="landing-section-header">
            <div className="landing-section-eyebrow">Why Talentry</div>
            <h2 className="landing-section-title">
              Real Skills Deserve Better Than a Paper Resume
            </h2>
            <p className="landing-section-desc">
              See practical mastery in action before day one of onboarding.
            </p>
          </div>

          <div className="landing-compare-grid">
            <div className="landing-compare-card">
              <h3 style={{ margin: 0, fontSize: '18px', color: '#991b1b' }}>
                ❌ Traditional Hiring
              </h3>
              <ul className="landing-compare-list">
                <li><span>•</span><span><strong>Paper Bias:</strong> Hands-on talent gets filtered out by plain CVs.</span></li>
                <li><span>•</span><span><strong>Blind Onboarding:</strong> No proof of tool safety before day one.</span></li>
                <li><span>•</span><span><strong>Messy Tracking:</strong> Tasks &amp; claims lost in WhatsApp &amp; Excel.</span></li>
              </ul>
            </div>

            <div className="landing-compare-card solution">
              <h3 style={{ margin: 0, fontSize: '18px', color: '#1d4ed8' }}>
                ✅ The Talentry Standard
              </h3>
              <ul className="landing-compare-list">
                <li><span>✓</span><span><strong>SkillCam Proof:</strong> 15s video demos prove real practical skill.</span></li>
                <li><span>✓</span><span><strong>Zero-Training AI:</strong> Plain-text SOPs graded automatically.</span></li>
                <li><span>✓</span><span><strong>Full Audit Trail:</strong> GPS attendance, 5★ tasks &amp; claims in one hub.</span></li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 3. How It Works (Clean Numbered Cards) */}
      <section id="how-it-works" className="landing-section-alt">
        <div className="landing-container">
          <div className="landing-section-header">
            <div className="landing-section-eyebrow">How It Works</div>
            <h2 className="landing-section-title">From Camera Demo to Paid Placement in 3 Steps</h2>
          </div>

          <div className="landing-steps-grid">
            <div className="landing-step-card">
              <div className="landing-step-body">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                  <span style={{ width: 38, height: 38, borderRadius: 10, background: '#eff6ff', color: '#2563eb', fontWeight: 800, fontSize: 16, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>1</span>
                  <h3 style={{ margin: 0, fontSize: '18px' }}>Explore &amp; Apply</h3>
                </div>
                <p style={{ margin: 0, color: '#64748b', lineHeight: 1.55, fontSize: '14px' }}>
                  Students browse open internships and apply with their profile, while companies define practical requirements.
                </p>
              </div>
            </div>

            <div className="landing-step-card">
              <div className="landing-step-body">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                  <span style={{ width: 38, height: 38, borderRadius: 10, background: '#f5f3ff', color: '#7c3aed', fontWeight: 800, fontSize: 16, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>2</span>
                  <h3 style={{ margin: 0, fontSize: '18px' }}>Demonstrate via SkillCam</h3>
                </div>
                <p style={{ margin: 0, color: '#64748b', lineHeight: 1.55, fontSize: '14px' }}>
                  Record a short demonstration directly in the browser. Gemini AI transcribes actions and scores SOP compliance.
                </p>
              </div>
            </div>

            <div className="landing-step-card">
              <div className="landing-step-body">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                  <span style={{ width: 38, height: 38, borderRadius: 10, background: '#ecfdf5', color: '#16a34a', fontWeight: 800, fontSize: 16, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>3</span>
                  <h3 style={{ margin: 0, fontSize: '18px' }}>Onboard &amp; Get Certified</h3>
                </div>
                <p style={{ margin: 0, color: '#64748b', lineHeight: 1.55, fontSize: '14px' }}>
                  Complete daily tasks, log attendance, and earn verified employer badges backed by real practical evidence.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Feature Spotlight (Unique Passport Visual + 4 Compact Cards) */}
      <section id="features" className="landing-section">
        <div className="landing-container">
          <div className="landing-section-header">
            <div className="landing-section-eyebrow">Platform Capabilities</div>
            <h2 className="landing-section-title">Built for Modern Technical Workforce</h2>
          </div>

          <div style={{ marginBottom: 24, background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 16, overflow: 'hidden', display: 'grid', gridTemplateColumns: '1fr 1.15fr', boxShadow: '0 8px 24px -10px rgba(15, 23, 42, 0.1)' }}>
            <img src="/images/tvet-passport.jpg" alt="Verified Digital Skill Passport" style={{ width: '100%', height: '240px', objectFit: 'cover', display: 'block' }} />
            <div style={{ padding: '26px 30px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <span className="landing-pill" style={{ width: 'fit-content', marginBottom: 10 }}>
                🛡️ Verified Digital Skill Passport
              </span>
              <h3 style={{ margin: '0 0 8px', fontSize: '21px' }}>Tamper-Proof Credentials Backed by AI &amp; Mentors</h3>
              <p style={{ margin: 0, color: '#64748b', fontSize: '14.5px', lineHeight: 1.6 }}>
                Every SkillCam assessment, 5-star mentor task review, and earned badge builds a portable portfolio with a unique verification link for future employers.
              </p>
            </div>
          </div>

          <div className="landing-features-grid">
            <div className="landing-feature-card">
              <div className="landing-feature-icon">🎬</div>
              <h3 style={{ margin: '0 0 6px', fontSize: '15.5px' }}>Zero-Training Video AI</h3>
              <p style={{ margin: 0, color: '#64748b', lineHeight: 1.5, fontSize: '13px' }}>
                Write SOP rules in plain English — Gemini AI watches video and grades automatically.
              </p>
            </div>

            <div className="landing-feature-card">
              <div className="landing-feature-icon">⚡</div>
              <h3 style={{ margin: '0 0 6px', fontSize: '15.5px' }}>Edge Vision Option</h3>
              <p style={{ margin: 0, color: '#64748b', lineHeight: 1.5, fontSize: '13px' }}>
                Train custom browser vision models for real-time confidence meters during drills.
              </p>
            </div>

            <div className="landing-feature-card">
              <div className="landing-feature-icon">📍</div>
              <h3 style={{ margin: '0 0 6px', fontSize: '15.5px' }}>GPS &amp; QR Attendance</h3>
              <p style={{ margin: 0, color: '#64748b', lineHeight: 1.5, fontSize: '13px' }}>
                Verified workshop clock-ins and streamlined digital leave approvals.
              </p>
            </div>

            <div className="landing-feature-card">
              <div className="landing-feature-icon">💳</div>
              <h3 style={{ margin: '0 0 6px', fontSize: '15.5px' }}>Expense &amp; Payouts</h3>
              <p style={{ margin: 0, color: '#64748b', lineHeight: 1.5, fontSize: '13px' }}>
                Receipt uploads, mentor approvals &amp; payment slips with full audit logs.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Role Switcher with Unique Photos */}
      <section id="roles" className="landing-section-alt">
        <div className="landing-container">
          <div className="landing-section-header">
            <div className="landing-section-eyebrow">Tailored Value</div>
            <h2 className="landing-section-title">Designed for Students &amp; Employers</h2>
          </div>

          <div className="landing-tabs">
            <button
              type="button"
              className={`landing-tab-btn ${activeRole === 'student' ? 'active' : ''}`}
              onClick={() => setActiveRole('student')}
            >
              🎓 For Students &amp; Trainees
            </button>
            <button
              type="button"
              className={`landing-tab-btn ${activeRole === 'company' ? 'active' : ''}`}
              onClick={() => setActiveRole('company')}
            >
              🏢 For Companies &amp; Mentors
            </button>
          </div>

          <div className="landing-role-panel">
            <div>
              <div className="landing-pill">{roleData.badge}</div>
              <h3 style={{ fontSize: '26px', margin: '0 0 18px', lineHeight: 1.25 }}>
                {roleData.title}
              </h3>

              <ul className="landing-compare-list" style={{ marginTop: 0, marginBottom: 24 }}>
                {roleData.bullets.map((b, i) => (
                  <li key={i}>
                    <span style={{ color: '#16a34a', fontWeight: 800 }}>✓</span>
                    <span>
                      <strong>{b.bold}</strong> {b.text}
                    </span>
                  </li>
                ))}
              </ul>

              <Link to={roleData.ctaTo} className="landing-btn-primary">
                {roleData.ctaLabel} →
              </Link>
            </div>

            <div className="landing-role-photo">
              <img src={roleData.image} alt={roleData.imageAlt} />
            </div>
          </div>
        </div>
      </section>

      {/* 6. Final CTA Banner */}
      <section className="landing-cta-banner">
        <div className="landing-container">
          <h2 style={{ fontSize: '34px', fontWeight: 800, margin: '0 0 14px' }}>
            Ready to Show Your Skills &amp; Land the Role?
          </h2>
          <p style={{ fontSize: '16px', color: '#cbd5e1', maxWidth: 580, margin: '0 auto 28px', lineHeight: 1.6 }}>
            Join Talentry today for AI-powered practical skill verification and end-to-end internship management.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 14, flexWrap: 'wrap' }}>
            <Link to="/register?role=student" className="landing-btn-primary" style={{ padding: '12px 28px', fontSize: '15px' }}>
              🎓 Start as Student
            </Link>
            <Link to="/register?role=company" className="landing-btn-secondary" style={{ padding: '12px 28px', fontSize: '15px' }}>
              🏢 Hire Verified Talent
            </Link>
          </div>
        </div>
      </section>

      {/* 7. Footer */}
      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img src="/talentry-white-logo.png" alt="Talentry" style={{ height: 28, width: 'auto' }} />
            <span>© {new Date().getFullYear()} Talentry. All rights reserved.</span>
          </div>

          <div className="landing-footer-links">
            <Link to="/login">Sign In</Link>
            <Link to="/register">Register</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
