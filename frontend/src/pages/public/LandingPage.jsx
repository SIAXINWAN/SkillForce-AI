import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import './LandingPage.css';

const SKILLCAM_SCENARIOS = [
  {
    id: 'soldering',
    label: 'PCB Soldering SOP',
    image: '/images/skillcam-soldering.jpg',
    taskTitle: 'TASK: Precision PCB Soldering & ESD Safety SOP',
    liveDetection: '✓ ESD Wrist Strap + 45° Grip Detected (96%)',
    score: '94.2%',
    rating: 'Excellent',
    steps: [
      { time: '00:03', text: 'Candidate secures ESD wrist strap onto left wrist before touching PCB.' },
      { time: '00:09', text: 'Holds soldering iron steadily at 45° pencil grip angle without tremor.' },
      { time: '00:16', text: 'Withdraws solder wire smoothly before lifting iron tip. SOP Compliant ✓' },
    ],
  },
  {
    id: 'electrical',
    label: '3-Phase Relay Testing',
    image: '/images/tvet-electrical.jpg',
    taskTitle: 'TASK: 3-Phase Relay Panel & Multimeter Safety Check',
    liveDetection: '✓ Safety Goggles + Insulated Gloves Verified (98%)',
    score: '96.5%',
    rating: 'Excellent',
    steps: [
      { time: '00:02', text: 'Candidate wears clear safety goggles and insulated rubber work gloves.' },
      { time: '00:07', text: 'Sets digital multimeter selector cleanly before contacting relay terminals.' },
      { time: '00:14', text: 'Maintains steady probe alignment across L1-L2-L3 terminals. Passed ✓' },
    ],
  },
];

const ROLE_CONTENT = {
  student: {
    badge: 'For TVET Students & Apprentices',
    title: 'Prove Your Hands-On Talent Without Relying on a Paper Resume',
    desc: 'Let employers see your real technical execution. Complete quick SkillCam demonstrations from your laptop or phone, get objective AI feedback, and unlock paid internships with full protection.',
    bullets: [
      'Demonstrate real practical skills in 10–30 second camera assessments',
      'Instant structured AI feedback on safety, posture, and SOP accuracy',
      'Daily task logbook with 5-star mentor reviews & GPS/QR attendance',
      'Digital Skill Passport & tamper-proof verification link for future employers',
    ],
    ctaLabel: 'Register as Student',
    ctaTo: '/register?role=student',
  },
  company: {
    badge: 'For Employers & Industry Partners',
    title: 'Hire Job-Ready Technicians with Zero-Training AI Assessments',
    desc: 'Stop guessing from paper CVs. Define your workshop SOPs and grading criteria in plain English sentences — Gemini AI watches candidate demonstration videos and scores them automatically.',
    bullets: [
      'Zero model training needed: write plain-text SOP steps & scoring rubrics',
      'Review timestamped AI action logs & full candidate demonstration videos',
      'Manage daily intern tasks, attendance logs, and expense claims in one place',
      'Issue verifiable skill badges to build your talent pipeline',
    ],
    ctaLabel: 'Register as Company',
    ctaTo: '/register?role=company',
  },
};

export default function LandingPage() {
  const [activeRole, setActiveRole] = useState('student');
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [activeStepIdx, setActiveStepIdx] = useState(0);

  // Auto-advance active step highlight every 1.8s, and auto-switch camera scenario every 5.4s
  useEffect(() => {
    const stepTimer = setInterval(() => {
      setActiveStepIdx((prev) => {
        if (prev >= 2) {
          setScenarioIdx((s) => (s + 1) % SKILLCAM_SCENARIOS.length);
          return 0;
        }
        return prev + 1;
      });
    }, 1800);

    return () => clearInterval(stepTimer);
  }, []);

  const currentScenario = SKILLCAM_SCENARIOS[scenarioIdx];
  const roleData = ROLE_CONTENT[activeRole];

  return (
    <div className="landing-page">
      {/* Sticky Navbar */}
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
            <Link to="/verify">Verify Certificate</Link>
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

      {/* 1. Hero Banner */}
      <section className="landing-hero">
        <div className="landing-container landing-hero-grid">
          <div>
            {/* Full Talentry Logo with Graduation Cap & Special 'e' */}
            <div className="landing-hero-logo-wrap">
              <img src="/talentry-logo-full.jpg" alt="Talentry — Show Your Skills. Land the Role." />
            </div>

            <div className="landing-pill" style={{ display: 'flex', width: 'fit-content' }}>
              <span>✨</span> AI-Powered TVET Skill Verification &amp; Internship Platform
            </div>

            <h1 className="landing-hero-title">
              Show Your Skills. <br />
              <span>Land the Role.</span>
            </h1>

            <p className="landing-hero-subtitle">
              Bridge vocational talent and industry employers with <strong>SkillCam AI</strong>.
              Verify real hands-on skills through continuous camera video analysis, match with top technical roles,
              and manage the entire internship lifecycle in one trusted workspace.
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
              <span>✓ Zero-Training AI Assessment</span>
              <span>✓ Live Camera SOP Verification</span>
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

              {/* Camera Viewport with Real Workshop Image + HUD Overlay */}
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

              {/* Auto-Stepping Timestamped Action Sentences */}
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

            {/* Scenario Switcher Pills */}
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

      {/* 2. Why Talentry (Visual Workshop Showcase + Comparison) */}
      <section id="why-talentry" className="landing-section">
        <div className="landing-container">
          <div className="landing-section-header">
            <div className="landing-section-eyebrow">Why Talentry</div>
            <h2 className="landing-section-title">
              Paper Resumes Can&apos;t Show Workshop Mastery
            </h2>
            <p className="landing-section-desc">
              Skilled technicians and TVET graduates often struggle to express hands-on competence on paper,
              while employers face high trial-and-error hiring costs.
            </p>
          </div>

          {/* 3-Card Visual Showcase */}
          <div className="landing-visual-strip">
            <div className="landing-visual-card">
              <img src="/images/skillcam-soldering.jpg" alt="Hands-on Soldering Assessment" />
              <div className="landing-visual-caption">
                <strong>1. Real Tool Handling on Camera</strong>
                <span>SkillCam captures hand posture, ESD safety gear, and soldering angles directly from any webcam.</span>
              </div>
            </div>

            <div className="landing-visual-card">
              <img src="/images/tvet-electrical.jpg" alt="3-Phase Electrical SOP Verification" />
              <div className="landing-visual-caption">
                <strong>2. SOP Sequence &amp; Safety Audit</strong>
                <span>AI verifies PPE compliance and step-by-step testing procedures in chronological order.</span>
              </div>
            </div>

            <div className="landing-visual-card">
              <img src="/images/tvet-passport.jpg" alt="Verified Digital Skill Passport" />
              <div className="landing-visual-caption">
                <strong>3. Verified Digital Skill Passport</strong>
                <span>Every practical score &amp; mentor rating converts into a tamper-proof credential link.</span>
              </div>
            </div>
          </div>

          <div className="landing-compare-grid">
            <div className="landing-compare-card">
              <h3 style={{ margin: 0, fontSize: '18px', color: '#991b1b' }}>
                ❌ Traditional Hiring Process
              </h3>
              <ul className="landing-compare-list">
                <li><span>•</span><span>Great hands-on technicians get filtered out because of plain resumes.</span></li>
                <li><span>•</span><span>Employers cannot verify real tool handling or safety habits before onboarding.</span></li>
                <li><span>•</span><span>Internship progress, attendance, and allowance claims are scattered across WhatsApp &amp; Excel.</span></li>
                <li><span>•</span><span>Graduates leave with generic certificates that don&apos;t prove specific practical competencies.</span></li>
              </ul>
            </div>

            <div className="landing-compare-card solution">
              <h3 style={{ margin: 0, fontSize: '18px', color: '#1d4ed8' }}>
                ✅ The Talentry AI Standard
              </h3>
              <ul className="landing-compare-list">
                <li><span>✓</span><span><strong>SkillCam Video Verification:</strong> 15-second camera demos prove real practical skill objectively.</span></li>
                <li><span>✓</span><span><strong>Zero-Training Assessment:</strong> Employers type SOP rules in plain English — AI evaluates automatically.</span></li>
                <li><span>✓</span><span><strong>Unified Internship Lifecycle:</strong> GPS/QR clock-in, 5-star task reviews, and tracked expense payouts.</span></li>
                <li><span>✓</span><span><strong>Verified Skill Passport:</strong> Graduates earn tamper-proof digital badges backed by real AI evidence.</span></li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 3. How It Works */}
      <section id="how-it-works" className="landing-section-alt">
        <div className="landing-container">
          <div className="landing-section-header">
            <div className="landing-section-eyebrow">How It Works</div>
            <h2 className="landing-section-title">From Practical Demo to Paid Placement in 3 Steps</h2>
          </div>

          <div className="landing-steps-grid">
            <div className="landing-step-card">
              <div className="landing-step-num">1</div>
              <h3 style={{ margin: '0 0 8px', fontSize: '18px' }}>Explore &amp; Apply</h3>
              <p style={{ margin: 0, color: '#64748b', lineHeight: 1.6 }}>
                Students browse curated TVET jobs and internships matched to their trade, while companies publish roles with custom practical criteria.
              </p>
            </div>

            <div className="landing-step-card">
              <div className="landing-step-num">2</div>
              <h3 style={{ margin: '0 0 8px', fontSize: '18px' }}>Demonstrate via SkillCam</h3>
              <p style={{ margin: 0, color: '#64748b', lineHeight: 1.6 }}>
                No extra apps required. Candidates record a short demonstration in their browser while AI transcribes actions and scores SOP compliance.
              </p>
            </div>

            <div className="landing-step-card">
              <div className="landing-step-num">3</div>
              <h3 style={{ margin: '0 0 8px', fontSize: '18px' }}>Onboard &amp; Earn Credentials</h3>
              <p style={{ margin: 0, color: '#64748b', lineHeight: 1.6 }}>
                Track daily tasks, attendance, and claims transparently, culminating in an employer-verified Digital Skill Passport.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Feature Spotlight */}
      <section id="features" className="landing-section">
        <div className="landing-container">
          <div className="landing-section-header">
            <div className="landing-section-eyebrow">Platform Capabilities</div>
            <h2 className="landing-section-title">Built for Modern Technical Workforce &amp; TVET</h2>
          </div>

          <div className="landing-features-grid">
            <div className="landing-feature-card">
              <div className="landing-feature-icon">🎬</div>
              <h3 style={{ margin: '0 0 8px', fontSize: '17px' }}>Zero-Training Video AI</h3>
              <p style={{ margin: 0, color: '#64748b', lineHeight: 1.6, fontSize: '14px' }}>
                Powered by Gemini Multimodal VLM. Watch continuous candidate video, generate timestamped action sentences, and grade against rubrics automatically.
              </p>
            </div>

            <div className="landing-feature-card">
              <div className="landing-feature-icon">⚡</div>
              <h3 style={{ margin: '0 0 8px', fontSize: '17px' }}>Edge Vision Model Option</h3>
              <p style={{ margin: 0, color: '#64748b', lineHeight: 1.6, fontSize: '14px' }}>
                Train custom browser-based vision models directly inside Talentry for real-time live confidence feedback during drills.
              </p>
            </div>

            <div className="landing-feature-card">
              <div className="landing-feature-icon">⭐</div>
              <h3 style={{ margin: '0 0 8px', fontSize: '17px' }}>Daily Tasks &amp; 5-Star Reviews</h3>
              <p style={{ margin: 0, color: '#64748b', lineHeight: 1.6, fontSize: '14px' }}>
                Assign hands-on workshop tasks, collect visual proof logs, request corrections, and rate completed work from 1 to 5 stars.
              </p>
            </div>

            <div className="landing-feature-card">
              <div className="landing-feature-icon">📍</div>
              <h3 style={{ margin: '0 0 8px', fontSize: '17px' }}>Smart Attendance &amp; Leave</h3>
              <p style={{ margin: 0, color: '#64748b', lineHeight: 1.6, fontSize: '14px' }}>
                GPS/QR clock-in verification, shift compliance monitoring, and streamlined digital leave approvals for apprentices.
              </p>
            </div>

            <div className="landing-feature-card">
              <div className="landing-feature-icon">💳</div>
              <h3 style={{ margin: '0 0 8px', fontSize: '17px' }}>Expense Claims &amp; Payouts</h3>
              <p style={{ margin: 0, color: '#64748b', lineHeight: 1.6, fontSize: '14px' }}>
                Students upload receipts with proof attachments; companies approve and log payment slips with full financial audit trails.
              </p>
            </div>

            <div className="landing-feature-card">
              <div className="landing-feature-icon">🛡️</div>
              <h3 style={{ margin: '0 0 8px', fontSize: '17px' }}>Verifiable Skill Passport</h3>
              <p style={{ margin: 0, color: '#64748b', lineHeight: 1.6, fontSize: '14px' }}>
                Every earned badge and portfolio carries a unique verification code that any future employer can authenticate instantly at{' '}
                <Link to="/verify" style={{ color: '#2563eb', fontWeight: 600 }}>/verify</Link>.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Role Switcher */}
      <section id="roles" className="landing-section-alt">
        <div className="landing-container">
          <div className="landing-section-header">
            <div className="landing-section-eyebrow">Tailored Value</div>
            <h2 className="landing-section-title">Designed for Both Sides of the Talent Ecosystem</h2>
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
              <h3 style={{ fontSize: '26px', margin: '0 0 14px', lineHeight: 1.25 }}>
                {roleData.title}
              </h3>
              <p style={{ color: '#475569', fontSize: '15px', lineHeight: 1.65, margin: '0 0 22px' }}>
                {roleData.desc}
              </p>
              <Link to={roleData.ctaTo} className="landing-btn-primary">
                {roleData.ctaLabel} →
              </Link>
            </div>

            <div style={{ background: '#f8fafc', borderRadius: 12, padding: 24, border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b', marginBottom: 14, textTransform: 'uppercase' }}>
                Key Advantages
              </div>
              <ul className="landing-compare-list" style={{ marginTop: 0 }}>
                {roleData.bullets.map((b, i) => (
                  <li key={i}>
                    <span style={{ color: '#16a34a', fontWeight: 800 }}>✓</span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* TVET Trades Coverage */}
          <div style={{ textAlign: 'center', marginTop: 48 }}>
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Built for Core TVET &amp; Industrial Trades
            </div>
            <div className="landing-trades-wrap">
              {[
                '⚡ Electrical & Electronics',
                '🔧 Automotive Service',
                '❄️ HVAC & Refrigeration',
                '🔥 Welding & Fabrication',
                '🤖 Mechatronics & PLC',
                '💻 IT & Network Support',
              ].map((trade) => (
                <span key={trade} className="landing-trade-chip">
                  {trade}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. Final CTA Banner */}
      <section className="landing-cta-banner">
        <div className="landing-container">
          <h2 style={{ fontSize: '34px', fontWeight: 800, margin: '0 0 14px' }}>
            Ready to Prove Real Skills &amp; Build Better Teams?
          </h2>
          <p style={{ fontSize: '16px', color: '#cbd5e1', maxWidth: 600, margin: '0 auto 28px', lineHeight: 1.6 }}>
            Join Talentry today and experience AI-powered practical skill verification and seamless internship management.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 14, flexWrap: 'wrap' }}>
            <Link to="/register" className="landing-btn-primary" style={{ padding: '12px 28px', fontSize: '15px' }}>
              Create Free Account
            </Link>
            <Link to="/verify" className="landing-btn-secondary" style={{ padding: '12px 28px', fontSize: '15px' }}>
              Verify a Certificate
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
            <Link to="/verify">Certificate Verification</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
