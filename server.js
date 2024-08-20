const dotenv = require('dotenv');
dotenv.config();
const express = require('express');
const sequelize = require('./config/sequelizeConfig');


const app = express();
app.use(express.json());

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const circularRoutes = require('./routes/circulars');
const departmentRoutes = require('./routes/departments');
const roleRoutes = require('./routes/roles');
const requestRoutes = require('./routes/requests');

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/circulars', circularRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/requests', requestRoutes);

const PORT = process.env.PORT || 5000;

sequelize.sync().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
});
