// Experimental features, all OFF by default (set in frontend/.env, restart `npm run dev` after changing)
export const FEATURES = {
  modelTrainer: import.meta.env.VITE_FEATURE_MODEL_TRAINER === "true",
};
