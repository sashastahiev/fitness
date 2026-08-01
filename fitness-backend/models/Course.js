const mongoose = require('mongoose');

const CourseSchema = new mongoose.Schema({
  _id: String,
  nameRU: String,
  nameEN: String,
  description: String,
  directions: [String],
  fitting: [String],
  workouts: [{ type: String }],
  difficulty: String,
  durationInDays: Number,
  dailyDurationInMinutes: {
    from: Number,
    to: Number,
  },
});

module.exports = mongoose.model('Course', CourseSchema);