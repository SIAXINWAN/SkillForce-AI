import TrainerCore from '../../components/trainer/TrainerCore';

/**
 * Company trainer — saves to /company/ai-models.
 * Models created here have owner_company_id = authenticated company's ID → private.
 */
export default function CompanyTrainerPage() {
  return (
    <TrainerCore
      saveEndpoint="/company/ai-models"
      title="Train AI Model"
      trainerTag="skillforce-company"
      successMessage="Private AI model saved. It is inactive and visible only to your company under My AI Models."
    />
  );
}
