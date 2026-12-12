const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config/env');
const { pool } = require('./config/db');
const { sendOk, sendError } = require('./utils/response');
const errorHandler = require('./middleware/errorHandler');

const authRoutes = require('./routes/auth.routes');
const departmentsRoutes = require('./routes/departments.routes');
const termsRoutes = require('./routes/terms.routes');
const classroomsRoutes = require('./routes/classrooms.routes');
const relationsRoutes = require('./routes/relations.routes');
const companiesRoutes = require('./routes/companies.routes');
const postingsRoutes = require('./routes/postings.routes');
const studentsRoutes = require('./routes/students.routes');
const uploadsRoutes = require('./routes/uploads.routes');
const applicationsRoutes = require('./routes/applications.routes');
const documentsRoutes = require('./routes/documents.routes');
const notificationsRoutes = require('./routes/notifications.routes');
const reportsRoutes = require('./routes/reports.routes');

const app = express();

app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (config.corsOrigins.includes('*') || config.corsOrigins.includes(normalized)) {
        return callback(null, true);
      }
      if (config.corsAllowVercelPreviews && /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalized)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));

if (config.storage.driver === 'local') {
  app.use('/uploads', express.static(config.storage.localUploadDir));
}

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    return sendOk(res, { status: 'ok', db: 'connected' });
  } catch (err) {
    return sendOk(res, { status: 'ok', db: 'disconnected', detail: err.message });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/departments', departmentsRoutes);
app.use('/api/academic-terms', termsRoutes);
app.use('/api/classrooms', classroomsRoutes);
app.use('/api/companies', companiesRoutes);
app.use('/api/postings', postingsRoutes);
app.use('/api/students', studentsRoutes);
app.use('/api/uploads', uploadsRoutes);
app.use('/api/applications', applicationsRoutes);
app.use('/api/documents', documentsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api', relationsRoutes);

app.use((_req, res) => {
  return sendError(res, 'ไม่พบ Endpoint ที่ร้องขอ', 404);
});

app.use(errorHandler);

module.exports = app;
