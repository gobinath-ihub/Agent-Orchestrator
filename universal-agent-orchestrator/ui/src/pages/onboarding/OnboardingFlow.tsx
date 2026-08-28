import React, { useState } from 'react';
import ProjectSetup from './ProjectSetup';
import MissionSetup from './MissionSetup';
import GoalSetup from './GoalSetup';
import CeoAnalysis from './CeoAnalysis';
import CeoPlan from './CeoPlan';
import { useOnboarding } from '../../context/OnboardingContext';

export default function OnboardingFlow({ onComplete }: { onComplete: () => void }) {
  const { project, mission, plan } = useOnboarding();
  const [step, setStep] = useState(() => {
    if (plan) return 5;
    if (mission) return 3;
    if (project) return 2;
    return 1;
  });

  const advance = () => setStep(s => s + 1);

  return (
    <div className="min-h-screen bg-background">
      {step === 1 && <ProjectSetup onNext={advance} />}
      {step === 2 && <MissionSetup onNext={advance} />}
      {step === 3 && <GoalSetup onNext={advance} />}
      {step === 4 && <CeoAnalysis onNext={advance} />}
      {step === 5 && <CeoPlan onNext={() => {
        // When execution starts, we complete the onboarding flow
        // The App component will notice we have a plan in execution and render Dashboard
        onComplete();
      }} />}
    </div>
  );
}
