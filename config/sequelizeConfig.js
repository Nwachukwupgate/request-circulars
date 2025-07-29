const { Sequelize } = require('sequelize');

// Use the DATABASE_URL environment variable
console.log('DATABASE_URL:', process.env.DATABASE_URL);

const sequelize = new Sequelize(process.env.DATABASE_URL, {
  dialect: 'postgres',
  protocol: 'postgres',
  dialectOptions: {
    ssl: {
      require: true,
      rejectUnauthorized: false, // Necessary for connecting to Neon.tech
    },
  },
});
  
module.exports = sequelize;

//npx sequelize-cli migration:generate --name create-response-model
// npx sequelize-cli db:migrate --config ./config/sequelizeConfig.js
// const { Sequelize } = require('sequelize');
// require('dotenv').config();

// const sequelize = new Sequelize(process.env.DATABASE_URL, {
//   dialect: 'postgres',
//   logging: false,
// });

// module.exports = sequelize;

// module.exports = {
//   development: {
//     use_env_variable: 'DATABASE_URL',
//     dialect: 'postgres',
//     dialectOptions: {
//       ssl: {
//         require: true,
//         rejectUnauthorized: false, // Necessary for connecting to Neon.tech
//       },
//     },
//   },
//   production: {
//     use_env_variable: 'DATABASE_URL',
//     dialect: 'postgres',
//     dialectOptions: {
//       ssl: {
//         require: true,
//         rejectUnauthorized: false, // Necessary for connecting to Neon.tech
//       },
//     },
//   },
// };