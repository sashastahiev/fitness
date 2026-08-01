const mongoose = require('mongoose');

const WorkoutProgressSchema = new mongoose.Schema({
  workoutId: String,
  workoutCompleted: Boolean,
  progressData: [Number],
});

const ProgressSchema = new mongoose.Schema({
  userEmail: String,
  courseId: String,
  workoutsProgress: [WorkoutProgressSchema],
  courseCompleted: Boolean,
});

module.exports = mongoose.model('Progress', ProgressSchema);