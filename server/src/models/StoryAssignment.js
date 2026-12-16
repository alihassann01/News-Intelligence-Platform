const mongoose = require('mongoose');

const storyAssignmentSchema = new mongoose.Schema({
  _id: String,
  revision: { type: Number, required: true }
});

module.exports = mongoose.model('StoryAssignment', storyAssignmentSchema);
