import { Router } from 'express';
import { processManager } from '../labs/process-manager.js';
import { finishSessionRun } from '../learning/run-events.js';
import { registerCampaignRoutes } from './campaign-routes.js';
import { registerCtfRoutes } from './ctf-routes.js';
import { registerLearningRoutes } from './learning-routes.js';
import { registerPlatformRoutes } from './platform-routes.js';
import { registerRunRoutes } from './run-routes.js';
import { registerScenarioRoutes } from './scenario-routes.js';

export function createApiRouter(): Router {
  const router = Router();

  // Close run events for ad-hoc sessions when their process exits.
  processManager.on('process-end', (record) => {
    finishSessionRun(record);
  });

  registerPlatformRoutes(router);
  registerScenarioRoutes(router);
  registerLearningRoutes(router);
  registerCampaignRoutes(router);
  registerCtfRoutes(router);
  registerRunRoutes(router);

  return router;
}

export type { ReversalGuardPolicy, ReversalRoundResult } from './reversal.js';
