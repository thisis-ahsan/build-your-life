import mongoose from 'mongoose';
import { badRequest } from './errors.js';

export function toObjectId(value) {
  if (value instanceof mongoose.Types.ObjectId) return value;
  if (typeof value === 'string' && mongoose.isValidObjectId(value)) {
    return new mongoose.Types.ObjectId(value);
  }
  throw badRequest('Invalid identifier');
}
