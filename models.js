import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const U = { type: Schema.Types.ObjectId, index: true };
export const User = model('User', new Schema({ name: String, email: { type: String, unique: true, lowercase: true }, hash: String }));
export const Habit = model('Habit', new Schema({
  user: U, name: { type: String, required: true }, description: String,
  category: { type: String, enum: ['Study', 'Health', 'Personal Development', 'Productivity'], default: 'Study' },
  days: { type: [Number], default: [] },
  status: { type: String, enum: ['active', 'paused', 'archived'], default: 'active' },
}, { timestamps: true }));
const c = new Schema({ user: U, habit: Schema.Types.ObjectId, date: String });
c.index({ habit: 1, date: 1 }, { unique: true });
export const Completion = model('Completion', c);
export const Session = model('Session', new Schema({ user: U, room: String, subject: String, minutes: Number, date: String }, { timestamps: true }));
export const Room = model('Room', new Schema({ name: String, topic: String, owner: Schema.Types.ObjectId }, { timestamps: true }));
