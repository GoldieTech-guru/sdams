const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');

const config = require('./config/env');
const originCheck = require('./middleware/originCheck');
const healthRoutes = require('./routes/health.routes');
const authRoutes = require('./routes/auth.routes');
const adminRoutes = require('./routes/admin.routes');
const appointmentTypeRoutes = require('./routes/appointmentTypes.routes');
const slotRoutes = require('./routes/slots.routes');
const appointmentRoutes = require('./routes/appointments.routes');
const documentRoutes = require('./routes/documents.routes');
const reviewRoutes = require('./routes/reviews.routes');
const notificationRoutes = require('./routes/notifications.routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// With a reverse proxy in front, trust its X-Forwarded-For header (and no one else's).
app.set('trust proxy', config.trustProxy);

app.use(helmet());
app.use(
  cors({
    origin: config.frontendOrigin,
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
  }),
);
if (config.nodeEnv !== 'test') {
  app.use(morgan(config.nodeEnv === 'production' ? 'combined' : 'dev'));
}
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use(originCheck);

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/appointment-types', appointmentTypeRoutes);
app.use('/api/slots', slotRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/notifications', notificationRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;