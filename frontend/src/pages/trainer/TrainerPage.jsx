import TrainerCore from '../../components/trainer/TrainerCore';

/**
 * SuperAdmin trainer — saves to /admin/ai-models.
 * Models created here have owner_company_id = null → visible to ALL companies.
 */
export default function AdminTrainerPage() {
  return (
    <TrainerCore
      saveEndpoint="/admin/ai-models"
      title="Experimental Model Trainer (Admin)"
      trainerTag="skillforce-admin"
      successMessage="Public AI model saved. It is inactive and available to all companies under AI Models."
    />
  );
}
