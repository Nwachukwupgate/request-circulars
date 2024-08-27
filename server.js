const dotenv = require('dotenv');
dotenv.config();
const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('./models/User');
const sequelize = require('./config/sequelizeConfig');
const cors = require('cors')
const updateDailyStats = require("./utils/updateDailyStats")



const app = express();
app.use(cors({
  origin: true, // Allow all origins
}));
app.use(express.json());

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const circularRoutes = require('./routes/circulars');
const departmentRoutes = require('./routes/departments');
const roleRoutes = require('./routes/roles');
const requestRoutes = require('./routes/requests');
const dataRoutes = require('./routes/data')

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/circulars', circularRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/data', dataRoutes);

async function generateTokenForUser(email, password) {
  try {
    // Find the user by email and password
    const user = await User.findOne({ where: { email, password } });

    if (!user) {
      console.log('User not found or password incorrect');
      return;
    }

    // Generate a token
    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '1d' });
    console.log('Token for this user is here:', token);
  } catch (error) {
    console.error('Error generating token:', error);
  }
}

// Call the function to generate a token
// generateTokenForUser('promise@gmail.com', 'hashed99');

const PORT = process.env.PORT || 5000;
updateDailyStats()

sequelize.sync().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
});


