import { Router } from 'express';
import { requireAuth } from '../middlewares/authMiddleware';
import { listBanks, lookupCep, lookupCnpj, lookupNcm } from '../services/brasilApiService';

const router = Router();

router.use(requireAuth);

router.get('/cep/:cep', async (req, res, next) => {
  try {
    const result = await lookupCep(req.params.cep);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/cnpj/:cnpj', async (req, res, next) => {
  try {
    const result = await lookupCnpj(req.params.cnpj);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/banks', async (_req, res, next) => {
  try {
    const banks = await listBanks();
    res.json({ banks });
  } catch (err) {
    next(err);
  }
});

router.get('/ncm/:code', async (req, res, next) => {
  try {
    const result = await lookupNcm(req.params.code);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
