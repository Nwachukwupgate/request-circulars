const express = require('express');
const { 
  registerUser, 
  getUserDetails, 
  getAllEmployees, 
  getEveryEmployee, 
  getAccessibleUsers,
  updateProfile,
  uploadProfileImage,
  updateSettings,
  getSettings
} = require('../controllers/userController');
const authMiddleware = require('../middleware/auth');
const upload = require('../middleware/multer');
const router = express.Router();

// Register with optional profile image upload
router.post('/register', authMiddleware, upload.single('profileImage'), registerUser);
router.get('/profile', authMiddleware, getUserDetails);
router.put('/profile', authMiddleware, updateProfile);
router.post('/profile/upload-image', authMiddleware, uploadProfileImage);
router.get('/settings', authMiddleware, getSettings);
router.put('/settings', authMiddleware, updateSettings);
router.get('/', authMiddleware, getAllEmployees);
router.get('/employees', authMiddleware, getEveryEmployee);
router.get('/accessible-users', authMiddleware, getAccessibleUsers);

module.exports = router;
