// backend/db.js
const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    // Connect without the deprecated options
    await mongoose.connect('mongodb://localhost:27017/mern-auth-db');
    
    console.log('MongoDB connected successfully.');
  } catch (err) {
    console.error('MongoDB connection error:', err.message);
    process.exit(1); // Exit process with failure
  }
};

module.exports = connectDB;