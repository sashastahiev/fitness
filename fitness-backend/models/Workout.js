const mongoose = require('mongoose');

const WorkoutSchema = new mongoose.Schema({
  _id: String,
  name: String,
  video: String,
  exercises: [
    {
      name: String,
      quantity: Number,
    },
  ],
});

module.exports = mongoose.model('Workout', WorkoutSchema);