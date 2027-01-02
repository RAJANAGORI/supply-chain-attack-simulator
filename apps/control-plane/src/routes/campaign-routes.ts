import type { Router } from 'express';
import { getCampaign, getCampaignStatus, listCampaignStatus, resolveInjects, buildExecutionGraph, gradeRemediation } from '../registry/campaigns.js';

export function registerCampaignRoutes(router: Router): void {
  router.get('/campaigns', (_req, res) => {
    try {
      res.json(listCampaignStatus());
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load campaigns' });
    }
  });

  router.post('/campaigns/:id/exec-graph', (req, res) => {
    try {
      const campaign = getCampaign(req.params.id);
      if (!campaign) return res.status(404).json({ error: 'Campaign not found' });
      const capturesByScenario = (req.body?.capturesByScenario) as Record<string, Record<string, unknown>> | undefined;
      const nodes = buildExecutionGraph(campaign, capturesByScenario || {});
      res.json({ nodes, campaign: { id: campaign.id, title: campaign.title, chapters: campaign.chapters } });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to build exec graph' });
    }
  });

  router.post('/campaigns/:id/remediation', (req, res) => {
    try {
      const campaign = getCampaign(req.params.id);
      if (!campaign) return res.status(404).json({ error: 'Campaign not found' });
      const completedFlags = (req.body?.completedFlags ?? []) as string[];
      if (!campaign.remediation) return res.json({ items: [], grade: null });
      const grade = gradeRemediation(campaign.remediation, completedFlags);
      res.json({ items: campaign.remediation, grade });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load remediation' });
    }
  });

  router.post('/campaigns/:id/injects', (req, res) => {
    try {
      const campaign = getCampaign(req.params.id);
      if (!campaign) return res.status(404).json({ error: 'Campaign not found' });
      const completedScenarios = (req.body?.completedScenarios ?? []) as string[];
      const injects = resolveInjects(campaign, completedScenarios);
      res.json({ injects, campaign: { id: campaign.id, title: campaign.title } });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to resolve injects' });
    }
  });

  router.get('/campaigns/:id', (req, res) => {
    try {
      const status = getCampaignStatus(req.params.id);
      if (!status) return res.status(404).json({ error: 'Campaign not found' });
      res.json(status);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load campaign' });
    }
  });
}
