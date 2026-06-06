const dotenv = require('dotenv');
dotenv.config();
const express = require('express');
require('./cron/kpiCronJobs');
const jwt = require('jsonwebtoken');
const User = require('./models/User');
const sequelize = require('./config/sequelizeConfig');
// const sequelize = require('./models')
const cors = require('cors')
const updateDailyStats = require("./utils/updateDailyStats")
const cloudinary = require('cloudinary').v2;


const app = express();
const companyController = require('./controllers/companyController');

// Paystack webhook must use raw body for signature verification
app.post(
  '/api/companies/webhooks/paystack',
  express.raw({ type: 'application/json' }),
  companyController.paystackWebhook
);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

app.use(cors({
  origin: true, // Allow all origins
}));
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});


const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const circularRoutes = require('./routes/circulars');
const departmentRoutes = require('./routes/departments');
const roleRoutes = require('./routes/roles');
const requestRoutes = require('./routes/requests');
const dataRoutes = require('./routes/data');
const kpiRoutes = require('./routes/kpi')
const feedbackRoutes = require('./routes/feedback');
const notificationRoutes = require('./routes/notifications');
const companyRoutes = require('./routes/companies');
const supportRoutes = require('./routes/support');
const contactRoutes = require('./routes/contact');

app.use('/uploads', express.static('uploads'));
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/circulars', circularRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/data', dataRoutes);
app.use('/api/kpi', kpiRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/companies', companyRoutes);
app.use('/api/support', supportRoutes);
app.use('/api/contact', contactRoutes);

async function generateTokenForUser(email, password) {
  try {
    // Find the user by email and password
    const user = await User.findOne({ where: { email, password } });
    console.log("user", user);

    if (!user) {
      console.log('User not found or password incorrect');
      return;
    }

    // Generate a token
    const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '1d' });
    console.log('Token for this user is here:', token);
  } catch (error) {
    console.error('Error generating token:', error);
  }
}

// Call the function to generate a token
// generateTokenForUser('promise@gmail.com', 'hashed99');

const PORT = process.env.PORT || 5000;
updateDailyStats()

sequelize.sync()
  .then(() => {
    console.log('Database synchronized');
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch(err => {
    console.error('Error syncing database:', err);
  });

