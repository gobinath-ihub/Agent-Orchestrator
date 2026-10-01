import React, { useState } from 'react';
import ProjectSetup from './ProjectSetup';
import MissionSetup from './MissionSetup';
import GoalSetup from './GoalSetup';
import CeoAnalysis from './CeoAnalysis';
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
      {step === 4 && <CeoAnalysis onNext={() => {
        // When execution is fully completed, we complete the onboarding flow
        onComplete();
      }} />}
    </div>
  );
}
