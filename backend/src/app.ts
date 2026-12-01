import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { errorMiddleware, notFoundMiddleware } from './middlewares/error.middleware';
import apiRoutes from './routes';

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/api', apiRoutes);

app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
