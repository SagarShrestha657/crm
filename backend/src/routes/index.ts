import { Router } from 'express';
import auditRoutes from './audit.routes';
import authRoutes from './auth.routes';
import bucketRoutes from './bucket.routes';
import clientRoutes from './client.routes';
import healthRoutes from './health.routes';
import reportRoutes from './report.routes';
import roleRoutes from './role.routes';
import taskRoutes from './task.routes';
import userRoutes from './user.routes';

const apiRouter = Router();

apiRouter.use('/health', healthRoutes);
apiRouter.use('/auth', authRoutes);
apiRouter.use('/roles', roleRoutes);
apiRouter.use('/users', userRoutes);
apiRouter.use('/buckets', bucketRoutes);
apiRouter.use('/clients', clientRoutes);
apiRouter.use('/tasks', taskRoutes);
apiRouter.use('/reports', reportRoutes);
apiRouter.use('/audit-logs', auditRoutes);

export default apiRouter;
