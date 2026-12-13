import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import compression from 'compression';
import { env } from './config/env';
import { logger } from './utils/logger';
import authRoutes from './routes/authRoutes';
import utilsRoutes from './routes/utilsRoutes';
import publicRoutes from './routes/publicRoutes';
import adminProductsRoutes from './routes/adminProductsRoutes';
import adminClientsRoutes from './routes/adminClientsRoutes';
import adminPartnersRoutes from './routes/adminPartnersRoutes';
import adminAuditSettingsRoutes from './routes/adminAuditSettingsRoutes';
import adminFinanceRoutes from './routes/adminFinanceRoutes';
import adminProductionReportsRoutes from './routes/adminProductionReportsRoutes';
import adminDashboardIntelRoutes from './routes/adminDashboardIntelRoutes';
import partnerRoutes from './routes/partnerRoutes';
import webhookRoutes from './routes/webhookRoutes';

const app = express();

app.set('trust proxy', true);
app.use(compression({ threshold: 1024 }));
app.use(
  cors({
    origin: true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key', 'X-Requested-With', 'Accept', 'Origin'],
  })
);
app.options('*', cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.get('/health', (_req, res) => {
  res.json({
    status: 'online',
    app: 'AutoSinistros API',
    timestamp: new Date().toISOString(),
    port: env.PORT,
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/utils', utilsRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/admin', adminProductsRoutes);
app.use('/api/admin', adminClientsRoutes);
app.use('/api/admin', adminPartnersRoutes);
app.use('/api/admin', adminAuditSettingsRoutes);
app.use('/api/admin', adminFinanceRoutes);
app.use('/api/admin', adminProductionReportsRoutes);
app.use('/api/admin', adminDashboardIntelRoutes);
app.use('/api/partner', partnerRoutes);
app.use('/api/webhooks', webhookRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Rota ${req.method} ${req.url} não encontrada.`,
  });
});

app.use((err: Error & { status?: number }, req: Request, res: Response, _next: NextFunction) => {
  logger.error(`[API ERROR] ${req.method} ${req.url} - ${err.message}`);
  const origin = req.headers.origin;
  if (origin) {
    res.header('Access-Control-Allow-Origin', origin);
    res.header('Access-Control-Allow-Credentials', 'true');
  }
  res.status(err.status || 500).json({
    success: false,
    message: err.status && err.status < 500 ? err.message : 'Não foi possível concluir a operação agora. Tente novamente em instantes.',
  });
});

app.listen(env.PORT, () => {
  logger.info(`AutoSinistros API online na porta :${env.PORT} (${env.NODE_ENV})`);
});
