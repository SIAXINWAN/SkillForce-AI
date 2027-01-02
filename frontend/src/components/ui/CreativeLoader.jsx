import { useEffect, useState } from 'react';

const TVET_FACTS = [
  'SkillCam AI checks both posture stability and step-by-step SOP order in real time.',
  'Every approved workplace task automatically builds your verified Digital Portfolio.',
  'Hands-on camera assessments let TVET employers verify real workshop skills beyond paper resumes.',
  'You can connect a laptop webcam, external USB/phone camera, or upload a recorded video for SkillCam.',
  'Once hired, students unlock Worker Operations to log task progress, claim expenses, and earn badges.',
  'Employers can share verified SkillCam badges and portfolio credentials directly to LinkedIn.',
];

export default function CreativeLoader({ message = 'Loading workspace...', fullScreen = false }) {
  const [factIndex, setFactIndex] = useState(() => Math.floor(Math.random() * TVET_FACTS.length));

  useEffect(() => {
    const timer = setInterval(() => {
      setFactIndex((prev) => (prev + 1) % TVET_FACTS.length);
    }, 3600);
    return () => clearInterval(timer);
  }, []);

  const nextFact = () => setFactIndex((prev) => (prev + 1) % TVET_FACTS.length);

  return (
    <div className={fullScreen ? 'creative-loader-screen' : 'creative-loader-inline'}>
      <div className="creative-loader-card">
        <div className="creative-loader-spinner-wrap" aria-hidden="true">
          <div className="creative-loader-ring" />
          <img src="/favicon.png" alt="" className="creative-loader-logo" />
        </div>
        <div className="creative-loader-title">{message}</div>
        <div className="creative-loader-fact" onClick={nextFact} title="Click for another fact">
          <span className="creative-loader-fact-tag">Did you know?</span>
          <p>{TVET_FACTS[factIndex]}</p>
        </div>
      </div>
    </div>
  );
}
